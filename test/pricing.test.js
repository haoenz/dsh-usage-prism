import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  mkdtempSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, dirname, join } from 'node:path'
import { Pricing, normalize } from '../src/server/pricing.js'

const fallback = {
  holidays: JSON.parse(readFileSync(new URL('../src/server/holidays.json', import.meta.url), 'utf8')),
  rates: {},
}
const rate = { input: 0.5, cacheRead: 0.02, cacheWrite: 0, output: 4, peak: 1.5 }
const broken = [
  JSON.stringify({ holidays: ['2026-02-29'], rates: {} }),
  JSON.stringify({ holidays: [], rates: { Example: rate, example: rate } }),
  '{"rates":',
  '"just a string"',
  'null',
  '[]',
  '{"holidays":[],"rates":[]}',
  '{"rates":{"x":{"input":1,"cacheRead":0,"cacheWrite":0,"output":2,"peak":0.5}},"holidays":[]}',
  '{"rates":{"x":{"input":1,"cacheRead":0,"cacheWrite":0,"output":2}},"holidays":[]}',
  '{"rates":{"x":{"input":-1,"cacheRead":0,"cacheWrite":0,"output":2,"peak":1}},"holidays":[]}',
  '{"rates":{"":{"input":1,"cacheRead":0,"cacheWrite":0,"output":2,"peak":1}},"holidays":[]}',
  '{"rates":{"x":{"input":1,"cacheRead":0,"cacheWrite":0,"output":2,"peak":1}},"holidays":[true]}',
  '{"rates":{"x":{"input":1,"cacheRead":0,"cacheWrite":0,"output":2,"peak":1}},"holidays":"x"}',
  '{"holidays":[]}',
  '\uFEFF{"rates":{}}',
]
const names = (dir) => readdirSync(dir).sort()
function setup(t) {
  const dir = mkdtempSync(join(tmpdir(), 'pricing-test-'))
  t.after(() => {
    assert.equal(dirname(dir), tmpdir())
    assert.match(basename(dir), /^pricing-test-/)
    rmSync(dir, { recursive: true })
  })
  return dir
}
function brokenDir(t, bytes) {
  const dir = setup(t),
    file = join(dir, 'pricing.json')
  writeFileSync(file, bytes)
  return { dir, file }
}
function backupData(dir) {
  return readdirSync(dir)
    .filter((name) =>
      /^pricing\.json\.invalid\.[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(name),
    )
    .sort()
    .map((name) => readFileSync(join(dir, name)))
}

test('normalization is shared, allows zero cache rates and validates every field', () => {
  assert.deepEqual(normalize(' Example ', rate), ['example', rate])
  assert.deepEqual(normalize('Example', { ...rate, input: 0, output: 0, peak: 1 }), [
    'example',
    { ...rate, input: 0, output: 0, peak: 1 },
  ])
  for (const bad of ['', ' ', '\nName', 'x\0y', 'x'.repeat(201), 12, null, undefined])
    assert.throws(() => normalize(bad, rate), /model/)
  for (const bad of [
    { input: '1' },
    { output: NaN },
    { cacheRead: Infinity },
    { cacheWrite: -0.1 },
    { peak: 0.5 },
    { peak: 1000001 },
  ])
    assert.throws(() => normalize('Example', { ...rate, ...bad }), /price/)
  assert.throws(() => normalize('Example', { ...rate, input: undefined }), /price/)
  assert.throws(() => normalize('Example', null), /price/)
})

test('first use starts without any model prices and a new model persists across restarts', (t) => {
  const dir = setup(t),
    file = join(dir, 'pricing.json')
  const pricing = new Pricing(dir)
  assert.equal(pricing.file, file)
  assert.equal(pricing.warning, '')
  assert.deepEqual(JSON.parse(readFileSync(file)), { format: 2, ...fallback })
  pricing.save(' Synthetic ', rate)
  const reopened = new Pricing(dir)
  reopened.save('Second', { ...rate, input: 1.25 })
  assert.equal(reopened.rates.get('second').input, 1.25)
  assert.deepEqual(new Pricing(dir).rates.get('synthetic'), rate)
  const again = new Pricing(dir)
  assert.equal(again.warning, '')
  assert.equal(again.rates.get('second').input, 1.25)
  assert.deepEqual([...again.holidays], fallback.holidays)
  assert.equal(again.rates.size, Object.keys(fallback.rates).length + 2)
  assert.deepEqual(names(dir), ['pricing.json'])
})

test('legacy pricing reads defaults, keeps custom holidays, and preserves an empty rates map', (t) => {
  const dir = setup(t)
  const config = { rates: {}, holidays: ['2030-02-03'] }
  writeFileSync(join(dir, 'pricing.json'), JSON.stringify(config))
  const pricing = new Pricing(dir)
  assert.ok(pricing.rates instanceof Map)
  assert.equal(pricing.rates.size, 0)
  assert.equal(pricing.warning, '')
  assert.equal(pricing.holidays.size, 1)
  assert.ok(pricing.holidays.has('2030-02-03'))
  assert.deepEqual(pricing.save('Example', rate), { model: 'example', rate })
  assert.deepEqual(JSON.parse(readFileSync(pricing.file)), {
    format: 2,
    rates: { example: rate },
    holidays: ['2030-02-03'],
  })
  assert.deepEqual(names(dir), ['pricing.json'])
})

test('invalid files retain exact bytes and never invent prices before the first explicit save', (t) => {
  for (const bytes of broken) {
    const { dir, file } = brokenDir(t, bytes)
    const pricing = new Pricing(dir)
    const expected = new Map(Object.entries(fallback.rates))
    assert.equal(pricing.warning, 'pricing-invalid')
    assert.deepEqual(pricing.rates, expected)
    assert.deepEqual(pricing.holidays, new Set(fallback.holidays))
    assert.equal(readFileSync(file, 'utf8'), bytes)
    assert.deepEqual(names(dir), ['pricing.json'])
    assert.throws(() => pricing.save('x', { ...rate, input: -1 }), /price/)
    assert.equal(readFileSync(file, 'utf8'), bytes)
    assert.equal(pricing.warning, 'pricing-invalid')
    assert.deepEqual(names(dir), ['pricing.json'])
    const reopened = new Pricing(dir)
    assert.equal(reopened.warning, 'pricing-invalid')
    assert.deepEqual(reopened.rates, expected)
    reopened.save('Another', { ...rate, input: 1 })
    assert.equal(reopened.warning, '')
    assert.deepEqual(backupData(dir), [Buffer.from(bytes)])
    assert.equal(JSON.parse(readFileSync(file, 'utf8')).rates.another.input, 1)
    const after = new Pricing(dir)
    assert.equal(after.warning, '')
    assert.equal(after.rates.get('another').input, 1)
    assert.deepEqual(backupData(dir), [Buffer.from(bytes)])
    assert.equal(names(dir).length, 2)
  }
})

test('empty and non-UTF-8 files are backed up as raw bytes under unique names', (t) => {
  for (const bytes of [Buffer.alloc(0), Buffer.from([0xff, 0xfe, 0x80]), Buffer.from('null\n')]) {
    const { dir, file } = brokenDir(t, bytes)
    const existing = join(dir, 'pricing.json.invalid')
    mkdirSync(existing)
    const pricing = new Pricing(dir)
    assert.equal(pricing.warning, 'pricing-invalid')
    pricing.save('Example', rate)
    assert.equal(
      readFileSync(file, 'utf8'),
      JSON.stringify(
        { format: 2, holidays: fallback.holidays, rates: { ...fallback.rates, example: rate } },
        null,
        2,
      ) + '\n',
    )
    assert.deepEqual(backupData(dir), [bytes])
    assert.deepEqual(readdirSync(existing), [])
    assert.equal(names(dir).length, 3)
  }
})

test('external edits after startup prevent overwriting, backups, and temporary-file leftovers', (t) => {
  for (const before of [JSON.stringify({ holidays: ['2030-01-01'], rates: {} }), '{broken']) {
    const { dir, file } = brokenDir(t, before)
    const pricing = new Pricing(dir)
    const external = '{explicit external edit'
    writeFileSync(file, external)
    assert.throws(() => pricing.save('Example', rate), /pricing-changed/)
    assert.equal(readFileSync(file, 'utf8'), external)
    assert.deepEqual(backupData(dir), [])
    assert.deepEqual(names(dir), ['pricing.json'])
    assert.equal(pricing.rates.size, before === '{broken' ? Object.keys(fallback.rates).length : 0)
    assert.equal(pricing.warning, before === '{broken' ? 'pricing-invalid' : '')
  }
  const dir = setup(t),
    pricing = new Pricing(dir)
  writeFileSync(pricing.file, JSON.stringify({ ...fallback, rates: {} }, null, 2))
  assert.throws(() => pricing.save('Example', rate), /pricing-changed/)
  assert.equal(JSON.parse(readFileSync(pricing.file)).rates.example, undefined)
  assert.deepEqual(names(dir), ['pricing.json'])
})

test('external deletion is detected before writing a backup', (t) => {
  const { dir, file } = brokenDir(t, '{broken')
  const pricing = new Pricing(dir)
  rmSync(file)
  assert.throws(() => pricing.save('Example', rate), /pricing-changed/)
  assert.equal(readdirSync(dir).includes('pricing.json'), false)
  assert.deepEqual(backupData(dir), [])
  assert.deepEqual(names(dir), [])
})

test('a later conflict does not leave temporary files', (t) => {
  const dir = setup(t),
    pricing = new Pricing(dir)
  const original = readFileSync(pricing.file)
  mkdirSync(pricing.file + '.not-used')
  pricing.save('First', rate)
  assert.equal(new Pricing(dir).rates.get('first').output, rate.output)
  // readFileSync and writeFileSync cannot serialize concurrent JS. A real failed replacement is distinct.
  writeFileSync(pricing.file, '\u0000not the original')
  assert.notDeepEqual(readFileSync(pricing.file), original)
  assert.throws(() => pricing.save('Second', rate), /pricing-changed/)
  assert.deepEqual(readdirSync(dir).sort(), ['pricing.json', 'pricing.json.not-used'])
})

test('a save refuses a symlink target and malformed inputs leave the prior file intact', (t) => {
  const { dir, file } = brokenDir(t, '{broken')
  const other = join(dir, 'other.json')
  writeFileSync(other, 'untouched')
  rmSync(file)
  symlinkSync(other, file)
  const pricing = new Pricing(dir)
  assert.equal(pricing.warning, 'pricing-invalid')
  assert.throws(() => pricing.save('Example', rate), /pricing-changed/)
  assert.equal(readFileSync(other, 'utf8'), 'untouched')
  assert.deepEqual(backupData(dir), [])
  for (const bad of ['', ' ', 'x'.repeat(201), 'bad\nmodel'])
    assert.throws(() => pricing.save(bad, rate), /model/)
  for (const extra of [{ input: -1 }, { peak: 0.5 }, { cacheRead: Infinity }, { output: NaN }])
    assert.throws(() => pricing.save('Example', { ...rate, ...extra }), /price/)
  assert.deepEqual(backupData(dir), [])
})

test('recovering invalid pricing keeps all bundled holidays', (t) => {
  const dir = setup(t),
    file = join(dir, 'pricing.json')
  writeFileSync(file, 'invalid JSON')
  const pricing = new Pricing(dir)
  assert.equal(pricing.rates.size, Object.keys(fallback.rates).length)
  pricing.save('example', rate)
  assert.deepEqual(new Pricing(dir).holidays, new Set(fallback.holidays))
})

test('successful recovery clears the warning without ignoring future conflicts', (t) => {
  const { dir } = brokenDir(t, '"not json"')
  const pricing = new Pricing(dir)
  assert.equal(pricing.warning, 'pricing-invalid')
  pricing.save('Example', rate)
  assert.equal(pricing.warning, '')
  const later = new Pricing(dir)
  rmSync(later.file)
  writeFileSync(later.file, 'changed')
  assert.throws(() => later.save('Other', rate), /pricing-changed/)
  assert.equal(later.warning, '')
  assert.equal(readFileSync(later.file, 'utf8'), 'changed')
})

test('a save updates only the edited rate and doesn’t fabricate a default model', (t) => {
  const dir = setup(t),
    pricing = new Pricing(dir)
  const base = pricing.rates.size
  assert.equal(Object.hasOwn(fallback.rates, 'new-model-xyz'), false)
  assert.deepEqual(pricing.save('New-Model-XYZ', rate), { model: 'new-model-xyz', rate })
  assert.equal(pricing.rates.size, base + 1)
  assert.deepEqual(pricing.save('NEW-MODEL-XYZ', { ...rate, input: 1.25 }), {
    model: 'new-model-xyz',
    rate: { ...rate, input: 1.25 },
  })
  assert.equal(pricing.rates.size, base + 1)
  assert.deepEqual(pricing.rates.get('new-model-xyz').cacheWrite, 0)
  assert.deepEqual(Object.keys(pricing.rates.get('new-model-xyz')), [
    'input',
    'cacheRead',
    'cacheWrite',
    'output',
    'peak',
  ])
  assert.equal(new Pricing(dir).rates.get('new-model-xyz').input, 1.25)
  assert.deepEqual(names(dir), ['pricing.json'])
})
