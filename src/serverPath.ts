import { accessSync, constants, statSync } from 'node:fs'
import { homedir } from 'node:os'
import * as path from 'node:path'

const exe = process.platform === 'win32' ? 'blood.exe' : 'blood'

/** The `blood` program to start: the configured one, else from PATH, else where the installer puts it. */
export function findBlood(configured: string): string | undefined {
  if (configured) {
    const expanded = configured.replace(/^~(?=[\\/]|$)/, homedir())
    return /[\\/]/.test(expanded) ? runnable(path.resolve(expanded)) : fromPath(expanded)
  }
  // Editors started from the Dock or a desktop launcher often miss what a shell profile adds to PATH.
  const installed = process.platform === 'win32'
    ? path.join(process.env.LOCALAPPDATA ?? path.join(homedir(), 'AppData', 'Local'), 'Programs', 'Blood', 'bin', exe)
    : path.join(homedir(), '.blood', 'bin', exe)
  return fromPath(exe) ?? runnable(installed)
}

function fromPath(name: string): string | undefined {
  const file = process.platform === 'win32' && !path.extname(name) ? `${name}.exe` : name
  for (const dir of (process.env.PATH ?? '').split(path.delimiter)) {
    // A relative PATH entry would resolve inside whatever folder is open.
    const found = path.isAbsolute(dir) && runnable(path.join(dir, file))
    if (found) return found
  }
  return undefined
}

function runnable(file: string): string | undefined {
  try {
    accessSync(file, constants.X_OK)
    return statSync(file).isFile() ? file : undefined
  } catch {
    return undefined
  }
}
