import assert = require('node:assert/strict')
import { spawnSync } from 'node:child_process'
import { chmodSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { runInNewContext } from 'node:vm'
import { buildSync } from 'esbuild'
import { commandLine, findCo, terminalArgs, validateNumber, validateText } from '../src/cli'

const bundle = buildSync({
  entryPoints: ['src/extension.ts'], bundle: true, platform: 'node',
  external: ['vscode'], write: false
}).outputFiles[0].text

// Only the mock host sees this PATH. The fake co is never launched.
const dir = mkdtempSync(join(tmpdir(), 'wechat-reader-'))
const co = join(dir, 'co')
writeFileSync(co, '', { mode: 0o755 })
test.after(() => rmSync(dir, { recursive: true }))

function host(platform = 'darwin', path = dir) {
  const commands = new Map<string, () => Promise<void>>()
  const ui = {
    status: { text: '', show() {} },
    inputs: [] as string[], choice: 'Run', scheme: 'file',
    message: '', detail: '', copied: '', url: '', terminal: [] as string[]
  }
  const vscode = {
    Uri: { file: String, parse: String },
    env: {
      clipboard: { writeText(value: string) { ui.copied = value } },
      openExternal(url: string) { ui.url = url }
    },
    StatusBarAlignment: { Left: 1 },
    commands: { registerCommand: (id: string, fn: () => Promise<void>) => commands.set(id, fn) },
    window: {
      createStatusBarItem: () => ui.status,
      showInputBox: () => ui.inputs.shift(),
      showQuickPick: () => ui.inputs.shift(),
      showSaveDialog: () => ({ scheme: ui.scheme, fsPath: '/private/my file.md' }),
      showInformationMessage(message: string) { ui.message = message },
      showErrorMessage(message: string) { ui.message = message },
      showWarningMessage(message: string, ...items: any[]) {
        ui.message = message
        ui.detail = items[0].detail
        return items.find(item => item === ui.choice)
      },
      createTerminal(options: { shellArgs: string[] }) {
        return { show() { ui.terminal = Array.from(options.shellArgs) } }
      }
    }
  }
  const mod = { exports: {} as typeof import('../src/extension') }
  runInNewContext(bundle, {
    module: mod, process: { platform, env: { PATH: path } },
    require: (id: string) => id === 'vscode' ? vscode : require(id)
  })
  mod.exports.activate({ subscriptions: [] } as unknown as import('vscode').ExtensionContext)
  return { ui, run: (id: string) => commands.get('wechatReader.' + id)!() }
}

test('macOS only and missing co paths never open a terminal', async () => {
  const linux = host('linux')
  await linux.run('doctor')
  assert.match(linux.ui.status.text, /macOS only/)
  assert.match(linux.ui.message, /macOS only/)
  assert.deepEqual(linux.ui.terminal, [])
  const { ui, run } = host('darwin', '')
  assert.match(ui.status.text, /co not found/)
  ui.choice = 'Copy pip install connectonion'
  await run('list')
  assert.equal(ui.copied, 'pip install connectonion')
  ui.choice = 'Open docs'
  await run('doctor')
  assert.match(ui.url, /^https:\/\/docs.connectonion.com\//)
  assert.deepEqual(ui.terminal, [])
})

const cases: [string, string[], string[]][] = [
  ['doctor', [], ['doctor']],
  ['captureKeys', [], ['key', 'capture']],
  ['list', [''], []],
  ['list', ['5'], ['--limit', '5']],
  ['read', ['3'], ['read', '3']],
  ['search', ['合同 details'], ['search', '合同 details']],
  ['contacts', [], ['contacts']],
  ['export', ['contact.db', 'contact', 'md'], ['export', '--db', 'contact.db', '--table', 'contact', '--format', 'md', '--out', '/private/my file.md']]
]
for (const [id, inputs, args] of cases) {
  test('preview, copy and run ' + commandLine(args), async () => {
    const { ui, run } = host()
    assert.match(ui.status.text, /co found/)
    ui.inputs = [...inputs]
    ui.choice = 'Copy command'
    await run(id)
    assert.equal(ui.message, commandLine(args))
    assert.equal(ui.copied, ui.message)
    assert.match(ui.detail, /Full Disk Access/)
    assert.match(ui.detail, /key capture/)
    assert.deepEqual(ui.terminal, [])
    ui.inputs = [...inputs]
    ui.choice = id === 'captureKeys' ? 'Capture keys' : 'Run'
    await run(id)
    assert.deepEqual(ui.terminal.slice(2), [ui.message, co, 'wechat', ...args])
  })
}

test('cancelled prompts and remote export do not launch co', async () => {
  const { ui, run } = host()
  await run('list')
  await run('search')
  ui.scheme = 'vscode-remote'
  ui.inputs = ['contact.db', 'contact', 'json']
  await run('export')
  assert.match(ui.message, /local file/)
  ui.choice = 'Cancel'
  await run('captureKeys')
  assert.deepEqual(ui.terminal, [])
})

test('copied shell command and terminal preserve literal arguments', () => {
  const args = ['search', "it's 合同 $(echo unexpected) $HOME ; *"]
  const expected = ['wechat', ...args].join('\n') + '\n'
  const copied = spawnSync('/bin/sh', ['-c', 'co() { printf "%s\\n" "$@"; }; ' + commandLine(args)], { encoding: 'utf8' })
  assert.equal(copied.stdout, expected)
  const terminal = spawnSync('/bin/sh', terminalArgs('/bin/echo', args), { input: '\n', encoding: 'utf8' })
  assert.equal(terminal.status, 0)
  assert.ok(terminal.stdout.startsWith(commandLine(args) + '\nwechat ' + args.join(' ') + '\n'))
})

test('reject invalid inputs and non-executable files', () => {
  for (const value of ['', '0', '1.5', '-1', '1e2']) assert.ok(validateNumber(value))
  for (const value of ['  ', '--help', 'x\ny']) assert.ok(validateText(value))
  assert.equal(validateText('合同 details'), undefined)
  assert.equal(validateNumber('15'), undefined)
  chmodSync(co, 0o644)
  assert.equal(findCo(dir), undefined)
  chmodSync(co, 0o755)
})
