import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { test } from 'node:test'
import oniguruma from 'vscode-oniguruma'
import textmate from 'vscode-textmate'

const grammarFile = new URL('../syntaxes/blood.tmLanguage.json', import.meta.url)
const wasm = readFileSync(createRequire(import.meta.url).resolve('vscode-oniguruma/release/onig.wasm'))
await oniguruma.loadWASM(wasm.buffer.slice(wasm.byteOffset, wasm.byteOffset + wasm.byteLength))
const registry = new textmate.Registry({
  onigLib: Promise.resolve({
    createOnigScanner: sources => new oniguruma.OnigScanner(sources),
    createOnigString: text => new oniguruma.OnigString(text),
  }),
  loadGrammar: async () => textmate.parseRawGrammar(readFileSync(grammarFile, 'utf8'), 'blood.json'),
})
const grammar = (await registry.loadGrammar('source.blood'))!

/** Innermost scope of each token, without `.blood`, as [text, scope] pairs. */
function scopes(source: string): [string, string][] {
  let stack = textmate.INITIAL
  return source.split('\n').flatMap(line => {
    const result = grammar.tokenizeLine(line, stack)
    stack = result.ruleStack
    return result.tokens.map((token): [string, string] =>
      [line.slice(token.startIndex, token.endIndex), token.scopes.at(-1)!.replace(/\.blood$/, '')])
  })
}

function expect(source: string, expected: Record<string, string>): void {
  const found = scopes(source)
  for (const [text, scope] of Object.entries(expected)) {
    const token = found.find(([part]) => part.trim() === text)
    assert.equal(token?.[1], scope, `${text} in ${source}`)
  }
}

const NAME = 'variable.other.readwrite'

test('declarations', () => {
  expect('namespace shop.cart', { namespace: 'storage.type.namespace', 'shop.cart': 'entity.name.namespace' })
  expect('pub fn Line.total(l: Line) -> u64 {', { pub: 'storage.modifier', fn: 'storage.type.function', Line: 'entity.name.type', total: 'entity.name.function', l: NAME, u64: 'support.type.primitive' })
  expect('fn twice<T: Discard>(x: T) -> T {', { twice: 'entity.name.function', T: 'entity.name.type' })
  expect('priv const MAX_LEN: u64 = 0xFFu64', { MAX_LEN: 'variable.other.constant', '0xFFu64': 'constant.numeric' })
  expect('layer Users.Live: Users {', { layer: 'storage.type' })
  expect('type Percent = u64 where self <= 100', { type: 'storage.type', where: 'keyword.other', self: 'variable.language' })
  expect('test "keeps rows" {', { test: 'storage.type', 'keeps rows': 'string.quoted.double' })
  expect('@derive(Copy, Eq) pub enum Status { Open }', { derive: 'entity.name.function.decorator', Copy: 'entity.name.type', enum: 'storage.type' })
})

test('contextual keywords', () => {
  expect('fn f() needs { std.sys.Fs } fails { E } {', { needs: 'keyword.other', fails: 'keyword.other' })
  expect('fn rename(from: str, to: str) {', { from: NAME })
  expect('fn f(g: T -> T from { f }) {', { from: 'keyword.other' })
  expect('Sig { needs: [], fails: [], view: x, test: 1, layer }', { needs: NAME, fails: NAME, view: NAME, test: NAME, layer: NAME })
  expect('let view = fails_row', { view: NAME, fails_row: NAME })
  expect('fn g(x: view Item) {', { view: 'storage.modifier' })
  expect('let s = race { a, b }', { race: 'keyword.control' })
  expect('if scope {', { scope: NAME })
  expect('let b = cfg.default()', { default: 'entity.name.function' })
  expect('let r#fn = r#test', { 'r#fn': NAME, 'r#test': NAME })
  expect('Seed { a, ..move old }', { move: 'storage.modifier' })
})

test('calls, types and variants', () => {
  expect('sql.query_as<Order>(query)?', { query_as: 'entity.name.function', Order: 'entity.name.type', query: NAME })
  expect('Map.new<((str, A), B), Option<(X, Y)>>()', { new: 'entity.name.function' })
  expect('if a < b && c > (d) {', { a: NAME, b: NAME, c: NAME })
  expect('xs.filter { x => x.ok }', { filter: 'entity.name.function', ok: 'variable.other.property' })
  expect('let t: std.Tape = Option.None', { Tape: 'entity.name.type', Option: 'entity.name.type', None: 'variable.other.enummember' })
  expect('if x is .Some(v) {', { is: 'keyword.other', Some: 'variable.other.enummember' })
})

test('strings', () => {
  expect('"a$name ${user.id + 1} $$ \\n"', { $name: 'variable.other.interpolation', id: 'variable.other.property', '1': 'constant.numeric', $$: 'constant.character.escape', '\\n': 'constant.character.escape' })
  expect('r#"no $hole "quoted""# + tail', { 'no $hole "quoted"': 'string.quoted.double.raw', tail: NAME })
  expect('let s = """\n  a "b" // c\n  """\nlet after = 1', { 'a "b" // c': 'string.quoted.triple', after: NAME })
  expect(`let c = '"' + tail`, { tail: NAME })
  expect('let url = "http://x" // note', { '// note': 'comment.line.double-slash' })
})
