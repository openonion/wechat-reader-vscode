import * as vscode from 'vscode'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { Action, actions, commandLine, findCo, terminalArgs, validateNumber, validateText } from './cli'

const docs = 'https://docs.connectonion.com/zh/guides/claude-code-wechat'
const scope = 'macOS only · Local only · Read-only. Cannot send, reply, auto-reply, or delete messages.'
const limits = 'Reading requires Full Disk Access to the WeChat folder. On first use, co may run co wechat key capture. The CLI captures and saves database keys locally and may require extra steps. Databases without a captured key, including some migrated history, remain unreadable.'

async function install() {
  const copy = 'Copy pip install connectonion'
  const open = 'Open docs'
  const choice = await vscode.window.showWarningMessage(
    'WeChat Reader could not find co. Install ConnectOnion on your PATH, then reload VS Code.', copy, open)
  if (choice === copy) await vscode.env.clipboard.writeText('pip install connectonion')
  if (choice === open) await vscode.env.openExternal(vscode.Uri.parse(docs))
}

async function promptArgs(action: Action): Promise<string[] | undefined> {
  const input = vscode.window.showInputBox
  switch (action) {
    case 'doctor': return ['doctor']
    case 'captureKeys': return ['key', 'capture']
    case 'contacts': return ['contacts']
    case 'list': {
      const limit = await input({
        prompt: 'Number of recent chats (leave blank for the CLI default)',
        validateInput: value => value ? validateNumber(value) : undefined
      })
      if (limit !== undefined) return limit ? ['--limit', limit] : []
      return
    }
    case 'read': {
      const number = await input({
        prompt: 'Chat number from List recent chats (valid for 15 minutes)',
        validateInput: validateNumber
      })
      if (number) return ['read', number]
      return
    }
    case 'search': {
      const words = await input({ prompt: 'Search messages for', validateInput: validateText })
      if (words) return ['search', words]
      return
    }
    case 'export': {
      const db = await input({ prompt: 'Database file name from co wechat tables', placeHolder: 'contact.db', validateInput: validateText })
      if (!db) return
      const table = await input({ prompt: 'Table name', placeHolder: 'contact', validateInput: validateText })
      if (!table) return
      const format = await vscode.window.showQuickPick(['json', 'md'], { title: 'Export format' })
      if (!format) return
      const file = await vscode.window.showSaveDialog({
        title: 'Export plaintext to a private local folder',
        defaultUri: vscode.Uri.file(join(homedir(), 'wechat-export.' + format)),
        filters: { [format === 'json' ? 'JSON' : 'Markdown']: [format] }
      })
      if (!file) return
      if (file.scheme !== 'file' || file.authority || /[\x00-\x1f\x7f]/.test(file.fsPath)) {
        await vscode.window.showErrorMessage('Choose a local file with no control characters in its path.')
        return
      }
      return ['export', '--db', db, '--table', table, '--format', format, '--out', file.fsPath]
    }
  }
}

export function activate(context: vscode.ExtensionContext) {
  const status = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Left, 10)
  status.command = 'wechatReader.doctor'
  status.tooltip = scope + '\n' + limits + '\nClick to check setup.'
  context.subscriptions.push(status)

  function refresh() {
    const unsupported = process.platform !== 'darwin' ? 'macOS only'
      : vscode.env.remoteName ? 'Open a local window' : undefined
    const co = unsupported ? undefined : findCo(process.env.PATH)
    status.text = 'WeChat Reader: ' + (unsupported ?? (co ? 'co found' : 'co not found'))
    return { unsupported, co }
  }

  async function run(action: Action) {
    const { unsupported, co } = refresh()
    if (unsupported) return vscode.window.showInformationMessage(unsupported + '. ' + scope)
    if (!co) return install()
    const args = await promptArgs(action)
    if (!args) return

    const runLabel = action === 'captureKeys' ? 'Capture keys' : 'Run'
    const copy = 'Copy command'
    const warning = action === 'export' ? '\nExport writes a plaintext file. Avoid shared or synced folders.' : ''
    const choice = await vscode.window.showWarningMessage(commandLine(args), {
      modal: true, detail: scope + '\n\n' + limits + warning
    }, runLabel, copy)
    if (choice === copy) return vscode.env.clipboard.writeText(commandLine(args))
    if (choice !== runLabel) return

    const terminal = vscode.window.createTerminal({
      name: 'WeChat Reader',
      cwd: homedir(),
      shellPath: '/bin/sh',
      shellArgs: terminalArgs(co, args),
      isTransient: true
    })
    terminal.show()
  }

  refresh()
  status.show()
  for (const action of actions) {
    context.subscriptions.push(vscode.commands.registerCommand('wechatReader.' + action, () => run(action)))
  }
}
