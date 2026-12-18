import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  trendWindow,
  trendSeries,
  trendParts,
  linePath,
  trendHasData,
  trendCount,
  trendBucket,
  SPARSE_HOURS,
} from '../src/client/trend.js'

const DAY = 86400000,
  parts = ['input', 'output', 'cacheRead', 'cacheWrite']
const iso = (ms) => new Date(ms).toISOString().slice(0, 10)
const clock = (n) => String(n).padStart(2, '0') + ':00'

// Independent reference: the original dense hourly algorithm, used only for long-range equivalence.
function denseHours(rows, from, to) {
  const first = Date.parse(from),
    end = Date.parse(to),
    buckets = [],
    byDate = new Map()
  for (let ms = first; ms <= end; ms += DAY) {
    const date = iso(ms)
    byDate.set(date, buckets.length)
    for (let hour = 0; hour < 24; hour++) buckets.push({ from: date, to: date, hour })
  }
  for (const b of buckets) {
    Object.assign(b, {
      requests: 0,
      tokens: 0,
      cost: 0,
      ms: 0,
      generated: 0,
      unpriced: 0,
      input: 0,
      output: 0,
      cacheRead: 0,
      cacheWrite: 0,
      costs: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
    })
  }
  for (const r of rows) {
    const index = byDate.get(r.date)
    const b = buckets[index + r.hour]
    if (!b) continue
    for (const k of ['requests', 'tokens', 'cost', 'ms', 'generated', 'unpriced', ...parts]) b[k] += r[k] ?? 0
    for (const k of parts) b.costs[k] += r.costs?.[k] ?? 0
  }
  for (const b of buckets) {
    const input = b.input + b.cacheRead + b.cacheWrite
    b.hit = input ? (100 * b.cacheRead) / input : null
    b.speed = b.ms ? (1000 * b.generated) / b.ms : null
    b.title = b.from + ' · ' + clock(b.hour) + '–' + clock(b.hour + 1)
    b.label = clock(b.hour)
  }
  return buckets
}

const rows = [
  {
    date: '2026-01-02',
    hour: 3,
    requests: 2,
    tokens: 100,
    input: 10,
    output: 5,
    cacheRead: 85,
    cacheWrite: 0,
    cost: 0.5,
    ms: 1000,
    generated: 500,
    costs: { input: 0.1, output: 0.1, cacheRead: 0.1, cacheWrite: 0.2 },
  },
  {
    date: '2026-01-02',
    hour: 3,
    requests: 1,
    tokens: 50,
    input: 10,
    cacheRead: 40,
    cost: 0.2,
    ms: 100,
    generated: 20,
    costs: { input: 0.1, output: 0, cacheRead: 0.1, cacheWrite: 0 },
  },
  {
    date: '2026-02-15',
    hour: 0,
    requests: 3,
    tokens: 260,
    input: 200,
    cacheWrite: 60,
    generated: 25,
    ms: 900,
    cost: 3,
    costs: { input: 0.5, output: 0.2, cacheRead: 0.1, cacheWrite: 0.3 },
  },
  {
    date: '2026-03-31',
    hour: 23,
    requests: 1,
    tokens: 50,
    input: 10,
    cacheRead: 90,
    cost: 0,
    ms: 100,
    generated: 5,
    unpriced: 1,
    costs: {},
  },
]
const from = '2026-01-01',
  to = '2026-04-02'
const configs = [
  { bars: 'tokens', line: 'cost', hidden: [] },
  { bars: 'tokens', line: 'cost', hidden: [], cumulative: true },
  { bars: 'cost', line: 'hit', hidden: [], cumulative: true },
  { bars: 'off', line: 'speed', hidden: [], cumulative: true },
  { bars: 'requests', line: 'tokens', hidden: [], cumulative: true },
  { bars: 'tokens', line: 'requests', hidden: [] },
  { bars: 'cost', line: 'tokens', hidden: ['cacheWrite', 'output'], cumulative: true },
  { bars: 'off', line: 'off', hidden: [] },
]

test('long hourly windows keep the grid length while storing only hours with data', () => {
  const window = trendWindow(rows, from, to, 'hour')
  const hours = ((Date.parse(to) - Date.parse(from)) / DAY) * 24 + 24
  assert.ok(hours > SPARSE_HOURS)
  assert.equal(window.buckets.length, hours)
  assert.equal(trendCount(window), hours)
  assert.equal(window.buckets.stored().length, 3) // two rows merged into the same hour
  const bucket = trendBucket(window.buckets, 24 + 3)
  assert.equal(bucket.requests, 3)
  assert.equal(bucket.tokens, 150)
  assert.equal(bucket.hit, (100 * (85 + 40)) / (10 + 10 + 85 + 40))
  assert.equal(bucket.title, '2026-01-02 · 03:00–04:00')
  assert.equal(bucket.label, '03:00')
  assert.equal(bucket.costs.input, 0.2)
  // empty hours exist on demand with dense shape and zero counters
  const before = trendBucket(window.buckets, 0)
  assert.equal(before.requests, 0)
  assert.equal(before.hit, null)
  assert.equal(before.speed, null)
  assert.equal(before.title, '2026-01-01 · 00:00–01:00')
  assert.equal(before.label, '00:00')
  assert.deepEqual(before.costs, { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 })
  assert.equal(before === trendBucket(window.buckets, 0), true) // cached per slot
})

test('long-range buckets, availability, series and path equal the dense algorithm hour by hour', () => {
  const sparse = trendWindow(rows, from, to, 'hour')
  const dense = denseHours(rows, from, to)
  assert.equal(sparse.buckets.length, dense.length)
  for (let i = 0; i < dense.length; i++) {
    const a = sparse.buckets[i],
      b = dense[i]
    for (const k of [
      'from',
      'to',
      'hour',
      'requests',
      'tokens',
      'cost',
      'ms',
      'generated',
      'unpriced',
      'input',
      'output',
      'cacheRead',
      'cacheWrite',
      'hit',
      'speed',
      'title',
      'label',
    ])
      assert.deepEqual(a[k], b[k], 'bucket ' + i + ' ' + k)
    assert.deepEqual(a.costs, b.costs)
  }
  assert.deepEqual(trendParts(sparse.buckets, []), trendParts(dense, []))
  assert.deepEqual(trendParts(sparse.buckets, ['cacheRead']), trendParts(dense, ['cacheRead']))
  assert.equal(trendHasData(sparse.buckets), true)
  assert.equal(trendHasData(trendWindow([], from, to, 'hour').buckets), false)
  for (const config of configs) {
    const s = trendSeries(sparse.buckets, config),
      d = trendSeries(dense, config)
    assert.deepEqual(s.keys, d.keys)
    assert.equal(s.left, d.left)
    assert.equal(s.right, d.right)
    assert.equal(s.points.length, d.points.length)
    for (let i = 0; i < d.points.length; i++)
      assert.deepEqual(s.points[i], d.points[i], 'point ' + i + ' ' + JSON.stringify(config))
    assert.equal(
      linePath(s.points, 8, 700 / d.length, 17, 243, s.right),
      linePath(d.points, 8, 700 / d.length, 17, 243, d.right),
    )
  }
})

test('gaps share one zero point per stretch and cumulative values carry through empty hours', () => {
  const { buckets } = trendWindow(rows, from, to, 'hour')
  const config = { bars: 'tokens', line: 'cost', hidden: [] }
  const plain = trendSeries(buckets, config).points
  const first = 24 + 3 // 2026-01-02 03:00, the first stored hour
  assert.ok(plain[0] === plain[1] && plain[0] === plain[first - 1]) // leading gap shares one zero point
  assert.deepEqual(plain[first - 1], { stack: [0, 0, 0, 0], height: 0, dot: 0 })
  assert.ok(plain[first + 1] === plain[first + 100]) // the gap after it shares another
  assert.equal(plain[first].dot, 0.7)
  assert.equal(plain[first].height, 150)
  const cumulative = trendSeries(buckets, { ...config, cumulative: true }).points
  // stored hours: 2026-01-02 03:00 (slot 27), 2026-02-15 00:00 (1080), 2026-03-31 23:00 (2159)
  const mid = 1080,
    last = 2159
  // after the first stored hour the gap carries 0.7 and shares one object with the leading gap's successor
  assert.equal(cumulative[first + 1].dot, 0.7)
  assert.equal(cumulative[first + 1].height, 0)
  assert.ok(cumulative[first + 1] === cumulative[mid - 1])
  // 2026-02-15 adds 3: the next gap carries 3.7, without the partial flag
  assert.equal(cumulative[mid].dot, 3.7)
  assert.equal(cumulative[mid + 1].dot, 3.7)
  assert.equal(cumulative[mid + 1].partial, undefined)
  assert.ok(cumulative[mid + 1] === cumulative[last - 1])
  // 2026-03-31 marks unpriced cost: the last stored hour and the trailing gap keep 3.7 partial
  assert.equal(cumulative[last].dot, 3.7)
  assert.ok(cumulative[last].partial)
  assert.equal(cumulative.at(-1).dot, 3.7)
  assert.ok(cumulative.at(-1).partial)
  assert.ok(cumulative[last + 1] === cumulative.at(-1))
  // the leading gap has no data yet: cumulative cost starts at 0
  assert.equal(cumulative[0].dot, 0)
  assert.equal(cumulative[0].partial, undefined)
  const hit = trendSeries(buckets, { bars: 'tokens', line: 'hit', hidden: [], cumulative: true }).points
  assert.equal(hit[0].dot, null) // no data yet on the leading gap
  assert.ok(Math.abs(hit[first + 1].dot - (100 * (85 + 40)) / (10 + 10 + 85 + 40)) < 1e-9)
  // hidden parts still zero the stack and keep the line
  const hidden = trendSeries(buckets, {
    bars: 'tokens',
    line: 'cost',
    hidden: ['input', 'output', 'cacheWrite'],
  }).points
  assert.deepEqual(hidden[first].stack, [125]) // input, output and cacheWrite hidden
})

test('sparse buckets generate titles, labels and rates only when read', () => {
  const { buckets } = trendWindow(rows, from, to, 'hour')
  const stored = buckets.stored()
  assert.equal(stored.length, 3)
  // Before any read, derived fields are lazy accessors rather than computed strings.
  const raw = stored[0],
    hit = Object.getOwnPropertyDescriptor(raw, 'hit'),
    title = Object.getOwnPropertyDescriptor(raw, 'title')
  assert.equal(typeof hit.get, 'function')
  assert.equal(typeof title.get, 'function')
  assert.equal(raw.title, '2026-01-02 · 03:00–04:00')
  assert.equal(typeof Object.getOwnPropertyDescriptor(raw, 'title').get, 'undefined') // cached after first read
  assert.equal(raw.label, '03:00')
  assert.equal(raw.hit, (100 * (85 + 40)) / (10 + 10 + 85 + 40))
  assert.equal(raw.speed, (1000 * (500 + 20)) / (1000 + 100))
  // empty hours are created on demand, cached per slot, and stable once read
  const gap = trendBucket(buckets, 0)
  assert.equal(gap.hit, null)
  assert.equal(gap.title, '2026-01-01 · 00:00–01:00')
  assert.equal(gap.requests, 0)
  assert.equal(trendBucket(buckets, buckets.length), undefined)
  // long windows do not allocate a bucket per hour: stored hours are exactly the rows' hours
  assert.ok(buckets.length > SPARSE_HOURS)
  assert.equal(stored.length, 3)
})
