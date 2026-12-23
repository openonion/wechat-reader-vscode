# WeChat Reader

Read your own WeChat for Mac history in VS Code through [ConnectOnion](https://github.com/openonion/connectonion) and its `co wechat` CLI.

**macOS only · Local only · Read-only.** WeChat Reader cannot send, reply, auto-reply, or delete messages. The extension uploads nothing.

## Getting started

1. Install ConnectOnion separately with `pip install connectonion`. Make sure `co` is on the PATH available to VS Code, then reload the window.
2. Open a local, trusted VS Code window on your Mac. Click **WeChat Reader** in the status bar to preview **Doctor**. If `co` is missing, you can copy the install command or open the [setup guide](https://docs.connectonion.com/zh/guides/claude-code-wechat).
3. Review the command and choose **Run**. Follow the CLI's instructions in the integrated terminal. Press Return after the command exits to close the terminal.
4. Open the Command Palette (⇧⌘P) and select **WeChat Reader: List recent chats**. Use a chat number with **Read chat** within 15 minutes.

## Access and limitations

- Reading requires **Full Disk Access** for access to the WeChat folder. Follow Doctor's guidance on which app needs access. Full Disk Access grants broad access on your Mac.
- On first use, the CLI may start setup, including `co wechat key capture`. Capture may require extra steps. The CLI captures and saves database keys locally. The extension stores no keys or credentials.
- A database without a captured key is unreadable. For example, history migrated after the last capture may be missing from reads and searches. Check the coverage line in the recent chats list for databases that need another capture.
- Read-only applies to WeChat messages. **Export** writes a plaintext table to a file. Choose a private folder outside cloud sync and network drives. Terminal output and copied commands can contain sensitive text. Copying uses your system clipboard.
- Windows, Linux and remote VS Code windows are unsupported. The extension includes no CLI, Python runtime, MCP server or ACP integration.

## Commands

Each **WeChat Reader** action previews one command. **Copy command** copies that command without running it. To execute it in VS Code, choose **Run** or **Capture keys** instead.

| Command Palette action | CLI invocation | Result |
| --- | --- | --- |
| Doctor | `co wechat doctor` | Checks macOS, folder access and saved keys |
| Capture keys | `co wechat key capture` | Starts interactive key capture after confirmation |
| List recent chats | `co wechat` or `co wechat --limit N` | Lists numbered chats |
| Read chat | `co wechat read <n>` | Displays recent messages, oldest first |
| Search | `co wechat search <words>` | Finds matching text messages across readable chats |
| Contacts | `co wechat contacts` | Displays contact counts |
| Export | `co wechat export --db FILE --table NAME --format FORMAT --out FILE` | Writes one table as JSON (`json`) or Markdown (`md`) |

For Export, enter the database file name and table name shown by the separate CLI command `co wechat tables`. Select a format and a local destination.

## Development

Use Node.js 22.20 or later and npm.

```sh
npm ci
npm run typecheck
npm test
npm run build
npm run package
```

Tests use a mock VS Code host and synthetic data. Packaging builds the bundle and produces `wechat-reader-<version>.vsix`. Use **Extensions: Install from VSIX…** to try it locally. CI runs the checks and uploads the VSIX as a workflow artifact.

## Release

Run the **Release** workflow manually for a dry run. It checks and packages the extension and uploads the artifact. Manual runs never publish.

A pushed `v*` tag must match `v` followed by the version in `package.json`. On a matching tag push, the workflow publishes the same VSIX to both stores. Configure these GitHub Actions repository secrets for the respective publisher accounts.

| Secret | Store |
| --- | --- |
| `VSCE_PAT` | Visual Studio Code Marketplace |
| `OVSX_PAT` | Open VSX Registry |

A missing secret skips that store with a warning.
