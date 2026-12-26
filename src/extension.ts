import * as path from 'node:path'
import { commands, env, ExtensionContext, LogOutputChannel, TextDocument, Uri, window, workspace } from 'vscode'
import { LanguageClient, RevealOutputChannelOn } from 'vscode-languageclient/node'
import { findProjectRoot } from './projectRoot'
import { findBlood } from './serverPath'

const INSTALL_URL = 'https://github.com/anomalyco/blood#get-started'

let servers: Servers | undefined

export function activate(context: ExtensionContext): void {
  const output = window.createOutputChannel('Blood', { log: true })
  const running = (servers = new Servers(output))
  const manifests = workspace.createFileSystemWatcher('**/{package,workspace}.blood')
  context.subscriptions.push(
    output,
    manifests,
    manifests.onDidCreate(() => running.manifestsChanged()),
    manifests.onDidDelete(() => running.manifestsChanged()),
    manifests.onDidChange(() => running.manifestsChanged()),
    commands.registerCommand('blood.restartServer', () => running.restart()),
    commands.registerCommand('blood.showOutput', () => output.show()),
    workspace.onDidOpenTextDocument(document => running.open(document)),
    workspace.onDidGrantWorkspaceTrust(() => running.openAll()),
    workspace.onDidChangeConfiguration(event => {
      if (event.affectsConfiguration('blood.path') || event.affectsConfiguration('blood.languageServer.enabled')) {
        void running.restart()
      }
    }),
  )
  running.openAll()
}

export function deactivate(): Promise<void> | undefined {
  return servers?.stop()
}

interface Server {
  client: LanguageClient
  started: Promise<void>
}

/**
 * `blood lsp` serves one project per process, so each project root gets its own, started when the
 * first of its files is opened.
 */
class Servers {
  private readonly byRoot = new Map<string, Server>()
  private readonly rootByDir = new Map<string, string | undefined>()
  private readonly reported = new Set<string>()
  private stopping: Promise<void> | undefined

  constructor(private readonly output: LogOutputChannel) {}

  openAll(): void {
    workspace.textDocuments.forEach(document => this.open(document))
  }

  open(document: TextDocument): void {
    // `blood lsp` runs the toolchain version that the project pins, so it needs a trusted folder.
    if (document.languageId !== 'blood' || document.uri.scheme !== 'file' || !workspace.isTrusted) return
    if (this.stopping) return
    const config = workspace.getConfiguration('blood')
    if (!config.get<boolean>('languageServer.enabled', true)) return

    const root = this.rootOf(document.uri)
    if (!root) {
      this.reportOnce(document.uri.fsPath, () =>
        this.output.info(`No package.blood above ${document.uri.fsPath}, so the language server has no project to check.`))
      return
    }
    if (this.byRoot.has(root)) return

    const configured = config.get<string>('path', '').trim()
    const command = findBlood(configured)
    if (!command) {
      this.reportOnce('missing', () => void this.reportMissing(configured))
      return
    }
    this.start(root, command)
  }

  async restart(): Promise<void> {
    await this.stop()
    this.rootByDir.clear()
    this.reported.clear()
    this.openAll()
  }

  /** Restarts only when a manifest change moves an open file to another project. */
  manifestsChanged(): void {
    const roots = () => workspace.textDocuments
      .filter(document => document.languageId === 'blood' && document.uri.scheme === 'file')
      .map(document => this.rootOf(document.uri))
      .join('\n')
    const before = roots()
    this.rootByDir.clear()
    if (roots() !== before) void this.restart()
  }

  stop(): Promise<void> {
    this.stopping ??= Promise.all([...this.byRoot.values()].map(async ({ client, started }) => {
      // A client can't be stopped while it is starting.
      await started
      await client.dispose().catch(error => this.output.warn(`Stopping the language server: ${error}`))
    })).then(() => {
      this.byRoot.clear()
      this.stopping = undefined
    })
    return this.stopping
  }

  private start(root: string, command: string): void {
    this.output.info(`Starting ${command} lsp for ${root}`)
    // Projects can nest, which a glob in documentSelector can't express, so every request checks.
    const owns = (document: TextDocument) => this.rootOf(document.uri) === root
    const client = new LanguageClient(
      'blood',
      'Blood',
      // No `transport`: the client would pass `--stdio`, which blood 0.0.23 refuses.
      { command, args: ['lsp'], options: { cwd: root } },
      {
        documentSelector: [{ scheme: 'file', language: 'blood' }],
        workspaceFolder: { uri: Uri.file(root), name: path.basename(root), index: 0 },
        diagnosticCollectionName: 'blood',
        outputChannel: this.output,
        revealOutputChannelOn: RevealOutputChannelOn.Never,
        middleware: {
          didOpen: async (document, next) => { if (owns(document)) await next(document) },
          didChange: async (event, next) => { if (owns(event.document)) await next(event) },
          didSave: async (document, next) => { if (owns(document)) await next(document) },
          didClose: async (document, next) => { if (owns(document)) await next(document) },
          provideHover: (document, position, token, next) =>
            owns(document) ? next(document, position, token) : undefined,
          provideDefinition: (document, position, token, next) =>
            owns(document) ? next(document, position, token) : undefined,
          provideDocumentSymbols: (document, token, next) =>
            owns(document) ? next(document, token) : undefined,
          provideFoldingRanges: (document, context, token, next) =>
            owns(document) ? next(document, context, token) : undefined,
        },
      },
    )
    const started = client.start().catch(error => {
      this.output.error(`The language server for ${root} didn't start: ${error}`)
      void window.showErrorMessage(`The Blood language server didn't start for ${path.basename(root)}.`, 'Show Output')
        .then(choice => { if (choice) this.output.show() })
    })
    this.byRoot.set(root, { client, started })
  }

  private rootOf(uri: Uri): string | undefined {
    const dir = path.dirname(uri.fsPath)
    if (!this.rootByDir.has(dir)) this.rootByDir.set(dir, findProjectRoot(uri.fsPath))
    return this.rootByDir.get(dir)
  }

  private reportOnce(key: string, report: () => void): void {
    if (this.reported.has(key)) return
    this.reported.add(key)
    report()
  }

  private async reportMissing(configured: string): Promise<void> {
    const problem = configured
      ? `"blood.path" is set to "${configured}", but there is no such program.`
      : 'The "blood" command wasn\'t found, so there are no errors, hovers or definitions.'
    this.output.warn(problem)
    const choice = await window.showWarningMessage(problem, ...(configured ? [] : ['Install Blood']), 'Set Path')
    if (choice === 'Install Blood') await env.openExternal(Uri.parse(INSTALL_URL))
    if (choice === 'Set Path') await commands.executeCommand('workbench.action.openSettings', 'blood.path')
  }
}
