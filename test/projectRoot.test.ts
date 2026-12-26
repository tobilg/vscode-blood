import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import * as path from 'node:path'
import { after, test } from 'node:test'
import { findProjectRoot } from '../src/projectRoot.ts'

const root = mkdtempSync(path.join(tmpdir(), 'blood-root-'))
after(() => rmSync(root, { recursive: true }))

function write(file: string, text = ''): void {
  mkdirSync(path.dirname(path.join(root, file)), { recursive: true })
  writeFileSync(path.join(root, file), text)
}
const rootOf = (file: string) => {
  const found = findProjectRoot(path.join(root, file))
  return found && path.relative(root, found)
}

test('a package is its own root', () => {
  write('solo/package.blood')
  assert.equal(rootOf('solo/main.blood'), 'solo')
  assert.equal(rootOf('solo/a/b/deep.blood'), 'solo')
})

test('workspace members share the workspace root', () => {
  write('ws/workspace.blood', '/// Members: ["not/this"]\nWorkspace {\n    members: ["app", "pkg/*", "lib/**"] // "nor/this"\n}\n')
  for (const pkg of ['app', 'pkg/one', 'pkg/one/deep', 'lib/a/b', 'other', 'nor/this']) write(`ws/${pkg}/package.blood`)
  assert.equal(rootOf('ws/app/main.blood'), 'ws')
  assert.equal(rootOf('ws/pkg/one/src/x.blood'), 'ws')
  assert.equal(rootOf('ws/lib/a/b/x.blood'), 'ws')
  assert.equal(rootOf('ws/scripts/x.blood'), 'ws')
  assert.equal(rootOf('ws/pkg/one/deep/x.blood'), 'ws/pkg/one/deep', 'pkg/* is one level')
  assert.equal(rootOf('ws/other/x.blood'), 'ws/other')
  assert.equal(rootOf('ws/nor/this/x.blood'), 'ws/nor/this', 'comments do not count')
})

test('a workspace whose members cannot be read owns its packages', () => {
  write('broken/workspace.blood', 'Workspace { members: [')
  write('broken/app/package.blood')
  assert.equal(rootOf('broken/app/x.blood'), 'broken')
})

test('a module named workspace.blood is not a manifest', () => {
  write('mod/package.blood')
  write('mod/ui/workspace.blood', 'namespace mod.ui\npub struct Workspace { id: u64 }\n')
  assert.equal(rootOf('mod/ui/x.blood'), 'mod')
})

test('a file in no package has no root', () => {
  assert.equal(rootOf('loose/x.blood'), undefined)
})
