import { test } from 'node:test'
import assert from 'node:assert/strict'
import { legendHidden, stackOrder, trendSeries, trendWindow } from '../src/client/trend.js'

const rows = [
  {
    date: '2026-12-01',
    requests: 2,
    tokens: 1100,
    input: 100,
    output: 150,
    cacheRead: 800,
    cacheWrite: 50,
    cost: 7,
    costs: { input: 2, output: 1, cacheRead: 0.5, cacheWrite: 3.5 },
  },
  {
    date: '2026-12-02',
    requests: 1,
    tokens: 200,
    input: 50,
    output: 50,
    cacheRead: 100,
    cacheWrite: 0,
    cost: 2,
    costs: { input: 1, output: 1, cacheRead: 0, cacheWrite: 0 },
  },
]

test('stackOrder sorts each bar from largest to smallest and keeps ties stable', () => {
  const { buckets } = trendWindow(rows, '2026-12-01', '2026-12-02', 'day')
  assert.deepEqual(stackOrder(buckets[0], 'tokens'), ['cacheRead', 'output', 'input', 'cacheWrite'])
  assert.deepEqual(stackOrder(buckets[0], 'cost'), ['cacheWrite', 'input', 'output', 'cacheRead'])
  assert.deepEqual(stackOrder(buckets[1], 'tokens'), ['cacheRead', 'input', 'output', 'cacheWrite'])
  assert.deepEqual(stackOrder(buckets[0], 'tokens', ['cacheRead']), ['output', 'input', 'cacheWrite'])
  assert.deepEqual(stackOrder(buckets[0], 'requests'), ['requests'])
})

test('series carries per-bar orders for tokens and costs and omits gaps', () => {
  const { buckets } = trendWindow(rows, '2026-12-01', '2026-12-03', 'day')
  const tokens = trendSeries(buckets, { bars: 'tokens', line: 'cost', hidden: [] })
  assert.deepEqual(tokens.points[0].stack, [100, 150, 800, 50])
  assert.deepEqual(tokens.points[0].order, ['cacheRead', 'output', 'input', 'cacheWrite'])
  assert.deepEqual(tokens.points[1].order, ['cacheRead', 'input', 'output', 'cacheWrite'])
  assert.equal(tokens.points[2].order, undefined)
  const costs = trendSeries(buckets, { bars: 'cost', line: 'tokens', hidden: [] })
  assert.deepEqual(costs.points[0].order, ['cacheWrite', 'input', 'output', 'cacheRead'])
  assert.equal(costs.points[0].height, 7)
  const hidden = trendSeries(buckets, { bars: 'tokens', line: 'cost', hidden: ['cacheRead'] })
  assert.deepEqual(hidden.points[0].stack, [100, 150, 50])
  assert.deepEqual(hidden.points[0].order, ['output', 'input', 'cacheWrite'])
  const solo = legendHidden([], 'input', true)
  const isolated = trendSeries(buckets, { bars: 'tokens', line: 'cost', hidden: solo })
  assert.deepEqual(isolated.points[0].stack, [100])
  assert.deepEqual(isolated.keys, ['input'])
})

test('long hourly windows follow the same stack order', () => {
  const hourlyRows = [{ ...rows[0], hour: 3 }]
  const { buckets } = trendWindow(hourlyRows, '2026-12-01', '2027-02-01', 'hour')
  const series = trendSeries(buckets, { bars: 'tokens', line: 'cost', hidden: [] })
  assert.ok(buckets.length > 1000)
  const firstStored = series.points.findIndex((p) => p.height > 0)
  assert.deepEqual(series.points[firstStored].order, ['cacheRead', 'output', 'input', 'cacheWrite'])
})
