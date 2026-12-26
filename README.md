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

```sh
git clone https://github.com/tobilg/vscode-blood && cd vscode-blood
npm install
npm run package
code --install-extension blood-lang-0.1.0.vsix
```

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

Open this folder in VS Code and press F5 to try it in a second window. `npm test` runs the grammar and project tests, `npm run check` the type checker.

GitHub Actions packages every push to `main` as `blood-lang-latest.vsix`, at the bottom of the run's page under [Actions](https://github.com/tobilg/vscode-blood/actions/workflows/build.yml). A tag like `v1.2.3` creates a [release](https://github.com/tobilg/vscode-blood/releases) with `blood-lang-1.2.3.vsix`, which has that version.

Before you publish to the Marketplace, replace `publisher` in `package.json` with your own publisher ID and remove `"private": true`.

## License

MIT, see [LICENSE](LICENSE). The grammar, language configuration and drop logo are derived from the [Blood repository](https://github.com/anomalyco/blood), © 2026 Anomaly, also MIT: see [LICENSE-blood](LICENSE-blood).
