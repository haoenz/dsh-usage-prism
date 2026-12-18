import { test } from 'node:test'
import assert from 'node:assert/strict'
import { extract } from '../src/server/events.js'

const T = 1_800_000_000_000
const usage = (input, output, cacheRead, cacheWrite) => ({
  inputTokens: input, outputTokens: output,
  ...(cacheRead === undefined ? {} : { cacheReadTokens: cacheRead }),
  ...(cacheWrite === undefined ? {} : { cacheWriteTokens: cacheWrite }),
})
const stream = (firstAt, t, u) => [
  { type: 'chunk', time: firstAt, chunk: { type: 'text-delta', index: 0, text: 'x' } },
  { type: 'chunk', time: t, chunk: { type: 'usage', usage: u } },
]
const message = (seq, turn, step, provider, model, u, t = T + seq * 1000, firstTokenAt = null, streamOverride = undefined) => ({
  type: 'assistant/message', seq, time: t,
  data: {
    turn, step,
    message: { role: 'assistant', content: [{ type: 'text', text: 'conversation body' }], source: { provider, model } },
    ...(u === undefined ? {} : { usage: u }),
    stream: streamOverride ?? stream(firstTokenAt ?? t - 10, t, u ?? usage(0, 0)),
  },
})
const stepStart = (seq, turn, step, t) => ({ type: 'step/start', seq, time: t, data: { turn, step } })
const stepEnd = (seq, turn, step, t) => ({ type: 'step/end', seq, time: t, data: { turn, step } })
const header = { id: 's1', isSeeded: false, createdAt: T }

test('extracts normal assistant/message usage and timing with exact row shape', () => {
  const events = [
    stepStart(0, 1, 1, T),
    message(1, 1, 1, 'deepseek', 'flash', usage(100, 20, 30, 5), T + 500, T + 120),
    stepEnd(2, 1, 1, T + 500),
  ]
  const result = extract(events, header)
  assert.equal(result.title, '')
  assert.deepEqual(result.rows, [{
    seq: 1, time: T + 500, provider: 'deepseek', model: 'flash', kind: 'request',
    input: 100, cacheRead: 30, cacheWrite: 5, output: 20,
    latencyMs: 500, firstTokenMs: 120,
  }])
  assert.deepEqual(Object.keys(result.rows[0]), ['seq', 'time', 'provider', 'model', 'kind', 'input', 'cacheRead', 'cacheWrite', 'output', 'latencyMs', 'firstTokenMs'])
  assert.equal(JSON.stringify(result).includes('conversation body'), false)
})

test('missing usage is not metered; usage only in the final stream chunk is metered once', () => {
  const events = [
    stepStart(0, 1, 1, T),
    message(1, 1, 1, 'p', 'm', undefined, T + 100, T + 10, [{ type: 'chunk', time: T + 100, chunk: { type: 'finish', reason: { kind: 'stop' } } }]),
    stepEnd(2, 1, 1, T + 100),
    stepStart(3, 1, 2, T + 200),
    message(4, 1, 2, 'p', 'm', undefined, T + 900, T + 400),
    stepEnd(5, 1, 2, T + 900),
  ]
  const { rows } = extract(events, header)
  assert.equal(rows.length, 1)
  assert.equal(rows[0].seq, 4)
  assert.equal(rows[0].input, 0)
  assert.equal(rows[0].output, 0)
})

test('invalid or non-integer usage is rejected instead of producing bad counts', () => {
  const events = [
    message(0, 1, 1, 'p', 'm', { inputTokens: 1.5, outputTokens: 2 }),
    message(1, 1, 2, 'p', 'm', { inputTokens: -1, outputTokens: 2 }),
    message(2, 1, 3, 'p', 'm', { inputTokens: 1, outputTokens: 2, cacheReadTokens: NaN }),
    message(3, 1, 4, 'p', 'm', { inputTokens: 1, outputTokens: 2, totalTokens: 999 }),
    message(4, 1, 5, 'p', 'm', usage(1, 2)),
  ]
  const { rows } = extract(events, header)
  assert.equal(rows.length, 1)
  assert.equal(rows[0].seq, 4)
})

test('zero usage counts are valid rows; unknown start gives null latency', () => {
  const events = [message(0, 1, 1, 'p', 'm', usage(0, 0), T + 5, T + 1)]
  const { rows } = extract(events, header)
  assert.equal(rows.length, 1)
  assert.equal(rows[0].latencyMs, null)
  assert.equal(rows[0].firstTokenMs, null)
})

test('retry: a failed attempt with usage and the final message each count once; retry without usage adds nothing', () => {
  const events = [
    stepStart(0, 1, 1, T),
    { type: 'assistant/attempt', seq: 1, time: T + 100, data: { turn: 1, step: 1, stream: stream(T + 50, T + 100, usage(10, 0)) } },
    { type: 'llm/retry', seq: 2, time: T + 100, data: { retryId: 'r', turn: 1, step: 1, provider: 'p', mode: 'normal', policyKey: 'k', retry: 1, maxRetries: 5, delayMs: 1, failure: {} } },
    { type: 'llm/retry-started', seq: 3, time: T + 110, data: { retryId: 'r', turn: 1, step: 1, retry: 1 } },
    { type: 'assistant/attempt', seq: 4, time: T + 200, data: { turn: 1, step: 1, stream: [{ type: 'chunk', time: T + 200, chunk: { type: 'finish', reason: { kind: 'error' } } }] } },
    { type: 'llm/retry-started', seq: 5, time: T + 210, data: { retryId: 'r', turn: 1, step: 1, retry: 2 } },
    message(6, 1, 1, 'p', 'm', usage(20, 5), T + 400, T + 300),
    stepEnd(7, 1, 1, T + 400),
  ]
  const { rows } = extract(events, header)
  assert.deepEqual(rows.map(r => [r.seq, r.kind, r.input, r.output]), [[1, 'request', 10, 0], [6, 'request', 20, 5]])
  assert.equal(rows[1].firstTokenMs, 300)
})

test('ordinary session/end-seed without inherited flag never resets; inherited marker does', () => {
  const events = [
    stepStart(0, 1, 1, T),
    message(1, 1, 1, 'p', 'old', usage(1, 1), T + 10),
    stepEnd(2, 1, 1, T + 10),
    { type: 'session/end-seed', seq: 3, time: T + 20, data: {} },
    stepStart(4, 2, 1, T + 30),
    message(5, 2, 1, 'p', 'live', usage(2, 2), T + 40),
    stepEnd(6, 2, 1, T + 40),
    { type: 'session/end-seed', seq: 7, time: T + 50, data: { inherited: true } },
    stepStart(8, 3, 1, T + 60),
    message(9, 3, 1, 'p', 'new', usage(3, 3), T + 70),
    stepEnd(10, 3, 1, T + 70),
  ]
  const { rows } = extract(events, { ...header, isSeeded: true })
  assert.deepEqual(rows.map(r => r.seq), [9])
  // The untagged marker really is ordinary: without any inherited flag all three rows count.
  const noInherited = events.slice(0, 7).concat(events.slice(7).map((e, i) => (i === 0 ? { ...e, data: {} } : e)))
  assert.deepEqual(extract(noInherited, { ...header, isSeeded: true }).rows.map(r => r.seq), [1, 5, 9])
})

test('inheritedEventCount and the last inherited seed marker skip history but keep route', () => {
  const events = [
    { type: 'request/context', seq: 0, time: T, data: { provider: 'inherited-provider', model: 'inherited-model' } },
    stepStart(1, 1, 1, T),
    message(2, 1, 1, 'p', 'old', usage(1, 1), T + 10),
    { type: 'request/context', seq: 3, time: T + 15, data: { provider: 'pre-cut-provider', model: 'pre-cut-model' } },
    stepStart(4, 2, 1, T + 100),
    message(5, 2, 1, 'p', 'live', usage(2, 2), T + 200, T + 150),
    stepEnd(6, 2, 1, T + 200),
    { type: 'session/end-seed', seq: 7, time: T + 250, data: { inherited: true } },
    stepStart(8, 3, 1, T + 300),
    message(9, 3, 1, 'p', 'after', usage(3, 3), T + 400, T + 350),
  ]
  const inherited = extract(events.slice(0, 7), { ...header, isSeeded: true }, 5)
  assert.deepEqual(inherited.rows.map(r => r.seq), [5])
  assert.equal(inherited.rows[0].latencyMs, 100)
  assert.equal(inherited.rows[0].firstTokenMs, 50)
  // A live message without its own source falls back to the route folded from inherited history.
  const fallback = extract([
    { type: 'request/context', seq: 0, time: T, data: { provider: 'inherited-provider', model: 'inherited-model' } },
    { type: 'session/end-seed', seq: 1, time: T, data: { inherited: true } },
    stepStart(2, 2, 1, T),
    { type: 'assistant/message', seq: 3, time: T + 5, data: { turn: 2, step: 1, message: { role: 'assistant', content: [] }, usage: usage(4, 1), stream: [] } },
  ], { ...header, isSeeded: true }, 2)
  assert.equal(fallback.rows.length, 1)
  assert.equal(fallback.rows[0].provider, 'inherited-provider')
  assert.equal(fallback.rows[0].model, 'inherited-model')
})

test('compaction summary is kind compaction and an unconsumed failed attempt counts once', () => {
  const events = [
    { type: 'compaction/summary', seq: 0, time: T + 900, data: { provider: 'cp', model: 'cm', usage: usage(50, 10, 5, 1) } },
    { type: 'assistant/attempt', seq: 1, time: T + 950, data: { turn: 1, step: 1, stream: stream(T + 900, T + 950, usage(4, 1)) } },
  ]
  const { rows } = extract(events, header)
  assert.deepEqual(rows.map(r => r.kind), ['compaction', 'request'])
  assert.equal(rows[0].provider, 'cp')
  assert.equal(rows[0].latencyMs, null)
  assert.equal(rows[0].firstTokenMs, null)
})

test('auxiliary title/web requests with usage are kind aux; without usage they are skipped', () => {
  const events = [
    { type: 'session/title-llm-request', seq: 0, time: T + 10, data: { titleProvider: 'first', route: { provider: 'tp', model: 'tm' }, system: 'secret', messages: [] } },
    { type: 'session/title-llm-request', seq: 1, time: T + 20, data: { titleProvider: 'first', route: { provider: 'tp', model: 'tm' }, usage: usage(9, 4) } },
    { type: 'web/deepseek-search-llm-request', seq: 2, time: T + 30, data: { endpoint: 'x', apiVersion: '1', body: { model: 'wm', max_tokens: 10, messages: [] }, response: { usage: usage(6, 2, 1) } } },
  ]
  const { rows } = extract(events, header)
  assert.deepEqual(rows.map(r => [r.seq, r.kind, r.provider, r.model, r.input, r.output]), [
    [1, 'aux', 'tp', 'tm', 9, 4],
    [2, 'aux', '', 'wm', 6, 2],
  ])
  assert.equal(rows[0].latencyMs, null)
  assert.equal(rows[0].firstTokenMs, null)
})

test('route is folded from message source, request/header, request/context and model/selection', () => {
  const events = [
    { type: 'request/header', seq: 0, time: T, data: { header: { config: { provider: 'h', model: 'hm' } }, reason: 'initial' } },
    stepStart(1, 1, 1, T + 10),
    { type: 'assistant/message', seq: 2, time: T + 20, data: { turn: 1, step: 1, message: { role: 'assistant', content: [] }, usage: usage(1, 1), stream: [] } },
    { type: 'request/context', seq: 3, time: T + 30, data: { provider: 'c', model: 'cm' } },
    { type: 'assistant/message', seq: 4, time: T + 40, data: { turn: 1, step: 2, message: { role: 'assistant', content: [] }, usage: usage(2, 2), stream: [] } },
    { type: 'model/selection', seq: 5, time: T + 50, data: { provider: 'sel', model: 'sm' } },
    { type: 'assistant/message', seq: 6, time: T + 60, data: { turn: 1, step: 3, message: { role: 'assistant', content: [] }, usage: usage(3, 3), stream: [] } },
  ]
  const { rows } = extract(events, header)
  assert.deepEqual(rows.map(r => [r.provider, r.model]), [['h', 'hm'], ['c', 'cm'], ['sel', 'sm']])
})

test('title is the last explicit session/title event and never message content', () => {
  const events = [
    { type: 'session/title', seq: 0, time: T, data: { title: 'First', messageSeqs: [1], source: { kind: 'fallback' } } },
    { type: 'session/title', seq: 1, time: T + 1, data: { title: 'Final title', messageSeqs: [], source: { kind: 'user' } } },
    { type: 'user/message', seq: 2, time: T + 2, data: { content: [{ type: 'text', text: 'user prompt is not a title' }], source: { kind: 'human' } } },
  ]
  const { title, rows } = extract(events, header)
  assert.equal(title, 'Final title')
  assert.equal(rows.length, 0)
})

test('empty events and missing header are tolerated', () => {
  assert.deepEqual(extract([], undefined), { rows: [], title: '', webCalls: [] })
})
