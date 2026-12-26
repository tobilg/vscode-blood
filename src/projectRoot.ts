import { existsSync, readFileSync, statSync } from 'node:fs'
import * as path from 'node:path'

/**
 * The directory `blood lsp` would use as the root for `file`, or undefined when the file is in no
 * package. Same rule as `pkg_root_above` in the compiler: the nearest `workspace.blood` whose
 * members cover the nearest `package.blood`, else that `package.blood`.
 */
export function findProjectRoot(file: string): string | undefined {
  let pkg: string | undefined
  for (let dir = path.dirname(file); ; dir = path.dirname(dir)) {
    const members = workspaceMembers(path.join(dir, 'workspace.blood'))
    if (members) {
      const covered = !pkg || members === 'unknown' || coversMember(members, path.relative(dir, pkg))
      return covered ? dir : pkg
    }
    if (!pkg && isFile(path.join(dir, 'package.blood'))) pkg = dir
    if (path.dirname(dir) === dir) return pkg
  }
}

/** Members of a workspace manifest. An ordinary module may also be called `workspace.blood`. */
function workspaceMembers(manifest: string): string[] | 'unknown' | undefined {
  if (!isFile(manifest)) return undefined
  let text: string
  try {
    text = readFileSync(manifest, 'utf8')
  } catch {
    return 'unknown'
  }
  const code = text.replace(/^\uFEFF?(#!.*)?/, '').replace(/\/\/.*$/gm, '')
  if (!/^\s*\.?\s*Workspace\s*\{/.test(code)) return undefined
  const list = /\bmembers\s*:\s*\[([^\]]*)\]/.exec(code)
  return list ? [...list[1].matchAll(/"([^"]*)"/g)].map(m => m[1]) : 'unknown'
}

/** `pkg/*` covers one level, `pkg/**` every level below. */
export function coversMember(members: string[], relative: string): boolean {
  const entry = relative.split(path.sep).join('/')
  return members.some(member => {
    const pattern = member.replace(/^\.\//, '').replace(/\/$/, '')
    if (pattern.endsWith('/**')) return entry.startsWith(pattern.slice(0, -2))
    if (pattern.endsWith('/*')) return path.posix.dirname(entry) === pattern.slice(0, -2)
    return entry === pattern
  })
}

function isFile(file: string): boolean {
  return existsSync(file) && statSync(file).isFile()
}
