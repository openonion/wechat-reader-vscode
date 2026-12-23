import { accessSync, constants, statSync } from 'node:fs'
import { isAbsolute, join } from 'node:path'

export const actions = ['doctor', 'captureKeys', 'list', 'read', 'search', 'contacts', 'export'] as const
export type Action = typeof actions[number]

export function findCo(path: string | undefined): string | undefined {
  for (const directory of path?.split(':') ?? []) {
    if (!isAbsolute(directory)) continue
    const file = join(directory, 'co')
    try {
      accessSync(file, constants.X_OK)
      if (statSync(file).isFile()) return file
    } catch {
      // Missing or inaccessible PATH entry.
    }
  }
}

export function validateText(value: string) {
  if (!value.trim() || value.startsWith('-') || /[\x00-\x1f\x7f]/.test(value))
    return 'Enter text without control characters or a leading dash.'
}

export function validateNumber(value: string) {
  if (!/^[1-9]\d*$/.test(value) || !Number.isSafeInteger(Number(value)))
    return 'Enter a positive whole number.'
}

export function commandLine(args: string[]) {
  return ['co', 'wechat', ...args].map(arg =>
    /^[a-zA-Z0-9_./-]+$/.test(arg) ? arg : "'" + arg.replaceAll("'", "'\\''") + "'"
  ).join(' ')
}

// Keep the terminal open after co exits. Only the fixed script is shell code.
// $0 is the printable command, and "$@" contains the executable and its arguments.
export function terminalArgs(executable: string, args: string[]) {
  return ['-c', [
    'printf "%s\\n" "$0"',
    '"$@"',
    'result=$?',
    'printf "\\nExit code %s. Press Return to close." "$result"',
    'read -r answer',
    'exit "$result"'
  ].join('\n'), commandLine(args), executable, 'wechat', ...args]
}
