import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, dirname, basename } from 'node:path'
import { Ledger } from '../src/server/ledger.js'
import { Pricing } from '../src/server/pricing.js'
import { ReportReader } from '../src/server/reader.js'
import { normalizeDisplay, formatAmount } from '../src/client/display.js'
import { compileFeed } from '../src/server/community.js'
import { operations, usageTool } from '../src/server/index.js'
function fixture(t) {
  const dir = mkdtempSync(join(tmpdir(), 'prism-feed-'))
  const ledger = new Ledger(dir)
  t.after(() => {
    ledger.close()
    assert.equal(dirname(dir), tmpdir())
    assert.match(basename(dir), /^prism-feed-/)
    rmSync(dir, { recursive: true })
  })
  return ledger
}
const base = (n) => ({
  inputCostPerMillion: n,
  outputCostPerMillion: 0,
  cacheCreationCostPerMillion: 0,
  cacheReadCostPerMillion: 0,
})
const manual = { input: 5, output: 0, cacheRead: 0, cacheWrite: 0, peak: 1 }
const start = Date.parse('2026-12-17T02:00:00Z')
const q = { from: '2026-12-17', hourly: true, profile: '1' }
const feed = {
  currency: 'RMB',
  version: 4,
  updatedAt: 1,
  models: [
    {
      modelId: 'unit',
      aliases: ['short'],
      aliasPatterns: ['^unit(-x|-y)?$'],
      ...base(1),
      timeRules: [{ ...base(0), startTime: start / 1000, endTime: start / 1000 }],
      dailySlots: [{ ...base(2), daysOfWeek: [4], windows: [{ startMinute: 540, endMinute: 720 }] }],
      contextTiers: [{ threshold: 2000000, ...base(4) }],
    },
  ],
}
const bytes = (f) => Buffer.from(JSON.stringify(f))
const event = (seq, model = 'unit', inputTokens = 1e6) => ({
  seq,
  time: start + seq * 1000,
  type: 'compaction/summary',
  data: {
    model,
    provider: 'u',
    usage: { inputTokens, cacheReadTokens: 0, outputTokens: 0, cacheWriteTokens: 0 },
  },
})
const header = { id: 's', cwd: '/demo' }
test('automatic attempt is durable even on failure; manual retry, restart, offline and version rollback', async (t) => {
  const db = fixture(t)
  db.replace(header, [event(1)])
  const dir = dirname(db.path)
  let calls = 0
  const offline = async () => {
    calls++
    throw Error('offline')
  }
  assert.equal((await db.syncPrices(true, offline)).failed, true)
  assert.equal(db.report(q).total.unpriced, 1)
  const other = new Ledger(dir)
  try {
    await other.syncPrices(true, offline)
    assert.equal(calls, 1)
  } finally {
    other.close()
  }
  await db.syncPrices(false, () => bytes(feed))
  assert.equal(db.report(q).total.cost, 2)
  const cached = readFileSync(join(dir, 'community.json'))
  for (const load of [
    offline,
    () => bytes({ ...feed, version: 3 }),
    () => bytes({ ...feed, models: [] }),
    () => bytes({ ...feed, currency: 'USD' }),
    () => Buffer.from('{broken'),
  ]) {
    assert.equal((await db.syncPrices(false, load)).failed, true)
    assert.deepEqual(readFileSync(join(dir, 'community.json')), cached)
  }
  const fresh = new Ledger(dir)
  try {
    await fresh.syncPrices(true, offline)
    assert.equal(calls, 2)
    assert.equal(fresh.report(q).total.cost, 2)
  } finally {
    fresh.close()
  }
})
test('one in-flight sync; manual edits win during and after fetch and reset returns to community', async (t) => {
  const db = fixture(t)
  db.replace(header, [event(1, 'short')])
  let calls = 0
  const load = () => {
    calls++
    return bytes(feed)
  }
  const pending = db.syncPrices(true, load)
  const second = db.syncPrices(false, load)
  db.save('unit', manual)
  await Promise.all([pending, second])
  assert.equal(calls, 1)
  const run = operations(db, {})
  assert.equal(db.report(q).total.cost, 5)
  assert.deepEqual(run({ action: 'prices' }).unit, manual)
  assert.deepEqual(Object.keys(JSON.parse(readFileSync(db.pricing.file)).rates), ['unit'])
  run({ action: 'resetPrice', model: 'unit' })
  assert.equal(run({ action: 'prices' }).unit.community, true)
  assert.equal(db.report(q).total.cost, 2)
  assert.equal(new Pricing(dirname(db.path)).manual.size, 0)
})
test('worker prices individual requests before aggregation, honors aliases, periods, tiers and billing timezone', async (t) => {
  const db = fixture(t)
  db.replace(header, [event(0), event(1), event(2, 'unit', 2e6), event(3, 'unit-x'), event(4, 'unknown')])
  await db.syncPrices(true, () => bytes(feed))
  const worker = new ReportReader(db)
  try {
    const r = await worker.read(q)
    assert.equal(r.total.cost, 12)
    assert.equal(r.total.unpriced, 1)
    assert.equal(r.hours[0].costs.input, 12)
    assert.equal(r.habits.peak, 2)
    assert.equal((await worker.read({ ...q, billingZone: 'UTC' })).total.cost, 10)
    assert.equal((await worker.read({ ...q, view: 'prices' })).missing[0], 'unknown')
  } finally {
    await worker.close()
  }
})
test('migration ignores only identical legacy defaults, preserves custom rates and explicit saves', (t) => {
  const db = fixture(t)
  const dir = dirname(db.path)
  const old = { input: 1, cacheRead: 0.02, cacheWrite: 0, output: 4, peak: 2 }
  const raw = bytes({ holidays: [], rates: { 'deepseek-flash': old, custom: manual } })
  writeFileSync(db.pricing.file, raw)
  const p = new Pricing(dir)
  assert.deepEqual([...p.rates.keys()], ['custom'])
  assert.deepEqual(readFileSync(p.file), raw)
  p.save('deepseek-flash', old)
  assert.deepEqual(new Pricing(dir).rates.get('deepseek-flash'), old)
})
test('reject duplicate models, negative prices, unbounded patterns and invalid time windows', () => {
  for (const extra of [
    { modelId: 'UNIT' },
    { modelId: 'other', inputCostPerMillion: -1 },
    { modelId: 'other', aliasPatterns: ['^(.*)+$'] },
    { modelId: 'other', dailySlots: [{ ...base(2), windows: [{ startMinute: 1, endMinute: 1500 }] }] },
  ])
    assert.throws(() => compileFeed({ ...feed, models: [...feed.models, { ...base(1), ...extra }] }))
})
test('pricing catalog combines all-time history with available models only; a failed adapter is isolated', async (t) => {
  const db = fixture(t)
  db.replace(header, [event(1, 'historical'), event(2, 'SHORT')])
  db.save('unused', manual)
  await db.syncPrices(false, () => bytes({ ...feed, usdExchangeRate: 7 }))
  const worker = new ReportReader(db)
  t.after(() => worker.close())
  let live = 'available'
  const run = operations(db, {}, null, worker, () => ({
    listProviders: () => [{ id: 'test' }, { id: 'failing' }],
    listModels: async (id) => {
      if (id === 'failing') throw Error('failed')
      return [{ id: live }, { id: 'short' }]
    },
  }))
  const result = await run({ action: 'catalog', from: '2030-01-01' })
  assert.deepEqual(result.models, ['available', 'historical', 'short'])
  assert.deepEqual(result.providers, ['failing', 'test', 'u'])
  assert.equal(result.partial, true)
  assert.equal(formatAmount(6.7, normalizeDisplay({ currency: 'USD' })), '$1.00')
  assert.deepEqual(result.missing.sort(), ['available', 'historical'])
  assert.deepEqual(Object.keys(result.rates), ['short'])
  assert.equal(result.rates.short.matched, 'unit')
  live = 'replacement'
  const visible = JSON.parse(await usageTool(run).execute({ action: 'prices' }))
  assert.deepEqual(Object.keys(visible).sort(), ['historical', 'replacement', 'short'])
  assert.equal(visible.replacement, null)
})
test('matching rules reprice report and catalog together, with exact manual prices taking priority', async (t) => {
  const db = fixture(t)
  db.replace(header, [event(1, 'route/unit'), event(2, 'short'), event(3, 'local')])
  await db.syncPrices(false, () => bytes(feed))
  const run = operations(db, {})
  const prev = db.rules
  const rules = { ...prev, communityAliases: false, stripPrefix: true, aliases: { local: 'unit' } }
  assert.equal(db.report(q).total.cost, 2)
  run({ action: 'saveRules', rules, previous: prev })
  assert.equal(db.report(q).total.cost, 4)
  assert.equal(db.report(q).total.unpriced, 1)
  assert.throws(() => db.saveRules(prev, prev), /pricing-changed/)
  assert.throws(() => db.saveRules({ ...rules, aliases: { a: 'a' } }, rules), /model/)
  const c = await run({ action: 'catalog' })
  assert.deepEqual(c.missing, ['short'])
  assert.equal(c.rates.local.matched, 'unit')
  assert.equal(c.rates['route/unit'].matched, 'unit')
  db.save('local', manual)
  assert.equal(db.report(q).total.cost, 7)
  assert.deepEqual((await run({ action: 'catalog' })).rates.local, manual)
  const restarted = new Ledger(dirname(db.path))
  try {
    assert.deepEqual(restarted.rules, rules)
    assert.equal(restarted.report(q).total.cost, 7)
  } finally {
    restarted.close()
  }
})
test('excluded providers retain all usage without cost, even with a shared model and missing rates', async (t) => {
  const db = fixture(t)
  const other = event(2)
  other.data.provider = 'pay'
  db.replace(header, [event(1), other, event(3, 'unknown')])
  db.save('unit', manual)
  const before = db.report(q).total
  assert.equal(before.cost, 10)
  db.saveRules({ ...db.rules, excluded: ['u'] }, db.rules)
  const worker = new ReportReader(db)
  try {
    for (const view of [undefined, 'overview', 'sessions', 'providers', 'overhead', 'models']) {
      const r = await worker.read({ ...q, view })
      assert.equal(r.total.tokens, before.tokens)
      assert.equal(r.total.requests, 3)
      assert.equal(r.total.cost, 5)
      assert.equal(r.total.unpriced, 0)
      assert.equal(r.hours[0].costs.input, 5)
    }
  } finally {
    await worker.close()
  }
  db.saveRules({ ...db.rules, excluded: [] }, db.rules)
  assert.deepEqual(db.report(q).total, before)
})
test('currency uses a fixed exchange rate for display and sidebar cannot be entirely empty', () => {
  const d = normalizeDisplay({ currency: 'USD', digits: 4, showCost: false, showTokens: false })
  assert.equal(d.showTokens, true)
  assert.equal(formatAmount(6.7, d), '$1.0000')
  assert.equal(formatAmount(67, d, true), '$10.0000')
  assert.equal(formatAmount(6.7, normalizeDisplay()), '¥6.70')
  assert.equal(formatAmount(0.001, normalizeDisplay()), '<¥0.01')
  assert.equal(normalizeDisplay({ showTokens: false, showCost: false, showRequests: true }).showTokens, false)
})
