# Blood for VS Code

Language support for [Blood](https://github.com/anomalyco/blood) (`.blood` files):

- Syntax highlighting, including contextual keywords, generic calls and `${...}` inside strings
- Errors and warnings as you type
- Hover, go to definition, outline, workspace symbol search and folding
- A file icon, shown when your icon theme has none for Blood
- Bracket pairs, auto-indent, `//` toggling and `///` comments that continue on the next line
- Breakpoints, for use with a debugger such as [CodeLLDB](https://github.com/vadimcn/codelldb)

Errors, hover and the other code features come from `blood lsp`, the language server inside the Blood compiler. It has no completion, rename, find references or formatting yet.

## Install

Download the `.vsix` file from the [latest release](https://github.com/tobilg/vscode-blood/releases/latest). In VS Code, open the Extensions view, choose **Install from VSIX...** in its `...` menu and pick the file.

Or in a terminal, on macOS or Linux, with `version` set to the release you want:

```sh
version=0.1.0
curl -fsSLO "https://github.com/tobilg/vscode-blood/releases/download/v$version/blood-lang-$version.vsix"
code --install-extension "blood-lang-$version.vsix"
```

VS Code can't install a `.vsix` from a URL, so the download is a separate step. The extension isn't in the VS Code Marketplace yet, so it doesn't update itself: repeat these steps for a new version.

If you have the extension from Blood's own repository (`anomalyco.blood`), uninstall it. Both define the same language.

For the language server you also need [Blood itself](https://github.com/anomalyco/blood#get-started). The extension looks for `blood` on `PATH`, then in the installer's folder. For any other place, set `blood.path`.

## How it finds your project

Blood checks whole packages, so a file needs a `package.blood` in its folder or above it. Members of a `workspace.blood` are checked together. You can open several projects at once: each gets its own server. A file in no package gets highlighting only.

## Settings and commands

| Setting | Default | |
| --- | --- | --- |
| `blood.path` | empty | Full path of the `blood` command |
| `blood.languageServer.enabled` | `true` | Turn off to keep only highlighting |

**Blood: Restart Language Server** and **Blood: Show Output** are in the command palette. To log the messages to and from the server, run **Developer: Set Log Level**, choose **Blood**, then **Trace**.

In a folder you haven't trusted, the language server doesn't start.

## Work on the extension

```sh
git clone https://github.com/tobilg/vscode-blood && cd vscode-blood
npm install
npm run package   # writes the .vsix
```

Open the folder in VS Code and press F5 to try the extension in a second window. `npm test` runs the grammar and project tests, `npm run check` the type checker.

GitHub Actions packages every push to `main` as `blood-lang-latest.vsix`, at the bottom of the run's page under [Actions](https://github.com/tobilg/vscode-blood/actions/workflows/build.yml).

### Release a version

Raise `version` in `package.json` and push that to `main`. Then push a tag with the same version:

```sh
git tag v1.2.3 && git push origin v1.2.3
```

This creates a [release](https://github.com/tobilg/vscode-blood/releases) with `blood-lang-1.2.3.vsix`. Don't create the release on GitHub's website, because the workflow fails if it already exists.

### Publish to the Marketplace

This isn't set up yet. It needs:

1. A publisher, created at [marketplace.visualstudio.com/manage](https://marketplace.visualstudio.com/manage).
2. Its ID as `publisher` in `package.json`, in place of `local`, and `"private": true` removed. This changes the extension's ID, so anyone who installed it from a release has to uninstall that one.
3. An access token for the publisher, saved as a secret in this repository, and a step in the workflow that runs `vsce publish`.

Cursor, Windsurf and VSCodium generally use [Open VSX](https://open-vsx.org) instead, which is a separate registry to publish to.

## License

MIT, see [LICENSE](LICENSE). The grammar, language configuration and drop logo are derived from the [Blood repository](https://github.com/anomalyco/blood), © 2026 Anomaly, also MIT: see [LICENSE-blood](LICENSE-blood).
