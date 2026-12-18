import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync, appendFileSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, dirname, basename } from 'node:path'
import { Ledger } from '../src/server/ledger.js'
import { ReportReader } from '../src/server/reader.js'
import { handler, operations, observe, usageTool } from '../src/server/index.js'
import { statusStore } from '../src/client/hooks.js'
import { reportQuery } from '../src/client/dashboard.js'
const header = {
  id: 's',
  cwd: '/tmp/example',
  createdAt: 100,
  config: { model: 'deepseek-flash', provider: 'demo' },
}
const time = Date.parse('2026-04-20T02:00:00Z'),
  range = { from: '2026-04-20', to: '2026-04-20' }
const usage = { inputTokens: 1000, outputTokens: 100, cacheReadTokens: 75, totalTokens: 1175 }
const e = (seq, type = 'assistant/message', data = { usage }) => ({ seq, type, data, time: time + seq * 10 })
function setup(t) {
  const dir = mkdtempSync(join(tmpdir(), 'prism-regression-'))
  let db = new Ledger(dir)
  t.after(() => {
    db.close()
    assert.equal(dirname(dir), tmpdir())
    assert.match(basename(dir), /^prism-regression-/)
    rmSync(dir, { recursive: true })
  })
  return {
    db,
    restart: () => {
      db.close()
      return (db = new Ledger(dir))
    },
  }
}
function persistence(events) {
  const reads = []
  const state = {
    events,
    revision: 1,
    header,
    cut: 0,
    reads,
    async list() {
      return [{ header: state.header, eventCount: state.events.length, revision: state.revision }]
    },
    async open() {
      return {
        header: state.header,
        inheritedEventCount: state.cut,
        async read(offset) {
          reads.push(offset)
          return { events: state.events.slice(offset) }
        },
        async close() {},
      }
    },
  }
  return state
}
test('append from a validated boundary, survive restart, keep route, timing, title and open web calls', async (t) => {
  const { db, restart } = setup(t)
  const src = persistence([
    e(0, 'session/title', { title: 'hello' }),
    e(1, 'model/selection', { model: 'glm-5.3', provider: 'p' }),
    e(2, 'step/start', { turn: 1, step: 1 }),
    e(3, 'tool/call', { callId: 'a', name: 'web_fetch', args: { query: 'PRIVATE TEXT' } }),
    e(4, 'assistant/attempt', {
      turn: 1,
      step: 1,
      stream: [{ type: 'chunk', time: time + 33, chunk: { type: 'text-delta', text: 'PRIVATE TEXT' } }],
    }),
  ])
  await db.refresh(src)
  assert.equal(db.status.errors, 0)
  assert.ok(!db.known.get('s').stamp.includes('PRIVATE TEXT'))
  const reopened = restart()
  await reopened.refresh(src)
  assert.deepEqual(src.reads, [0, 4])
  src.events.push(
    e(5, 'assistant/message', { turn: 1, step: 1, usage }),
    e(6, 'tool/result', { callId: 'a' }),
  )
  src.revision++
  await reopened.refresh(src)
  assert.equal(reopened.status.errors, 0)
  assert.deepEqual(src.reads, [0, 4, 4])
  const first = reopened.report(range)
  assert.equal(first.total.ms, 17)
  assert.equal(first.models[0].key, 'glm-5.3')
  assert.equal(first.sessions[0].label, 'hello')
  assert.equal(first.web[0].calls, 1)
  await reopened.refresh(src, true)
  const next = reopened.report(range)
  assert.deepEqual({ ...first, status: null }, { ...next, status: null })
})
test('truncation, replaced boundary and late seed marker fall back to complete replay', async (t) => {
  const { db } = setup(t)
  const src = persistence([e(0), e(1), e(2)])
  await db.refresh(src)
  src.events[2] = e(2, 'other')
  src.events.push(e(3))
  src.revision++
  await db.refresh(src)
  assert.equal(src.reads.at(-1), 0)
  assert.equal(db.report(range).total.requests, 3)
  src.events.push(e(4, 'session/end-seed', { inherited: true }), e(5))
  src.revision++
  await db.refresh(src)
  assert.equal(src.reads.at(-1), 0)
  assert.equal(db.report(range).total.requests, 1)
  src.events = [e(0), e(1)]
  src.revision++
  await db.refresh(src)
  assert.equal(src.reads.at(-1), 0)
  assert.equal(db.report(range).total.requests, 2)
  src.cut = 2
  src.revision++
  src.events.push(e(2))
  await db.refresh(src)
  assert.equal(db.report(range).total.requests, 1)
})
test('unavailable source preserves the last success and backs off instead of masking failures', async (t) => {
  const { db } = setup(t)
  const src = persistence([e(0)])
  await db.refresh(src)
  const last = db.status.lastSuccess
  assert.ok(last)
  let calls = 0
  src.list = async () => {
    calls++
    throw Error('private paths')
  }
  db.status.updated = 0
  const run = operations(db, src)
  run({ action: 'status' })
  await db.sync.pending
  for (let i = 0; i < 3; i++) {
    const s = run({ action: 'status' })
    assert.equal(s.lastError, 'list')
    assert.equal(s.errors, 1)
    assert.equal(s.lastSuccess, last)
    assert.ok(s.retryAt > Date.now())
    assert.equal(s.busy, false)
  }
  assert.equal(calls, 1)
  assert.equal(db.report(range).total.requests, 1)
  await db.refresh(persistence([e(0)]), true)
  assert.equal(db.status.errors, 0)
  assert.equal(db.status.retryAt, 0)
})
test('interrupted usage is billed but is not a completed request; malformed usage is rejected consistently', (t) => {
  const { db } = setup(t)
  const bad = { ...usage, totalTokens: 1 }
  db.replace(
    header,
    [e(0, 'assistant/message', { usage, interrupted: true }), e(1, 'assistant/message', { usage: bad })],
    0,
  )
  assert.equal(db.auxiliary({ sessionId: 's', time, requestId: 'a', model: 'x', usage: bad }), false)
  const r = db.report({ ...range, profile: '1' })
  assert.equal(r.total.tokens, 1175)
  assert.equal(r.habits.requests, 0)
  assert.equal(r.overheadTotal.requests, 0)
  assert.equal(r.habits.profile.records.busyDay, null)
})
test('live and replayed auxiliary calls match once in either order, even after a full rebuild', async (t) => {
  const { db } = setup(t)
  const aux = {
    sessionId: 's',
    model: 'deepseek-flash',
    provider: 'demo',
    purpose: 'session-title',
    requestId: 'a',
  }
  const live = () => Array.fromAsync(observe(db, aux, () => [{ type: 'usage', usage }, { type: 'finish' }]))
  const replay = () => db.replace(header, [e(0, 'session/title-llm-request', { usage, requestId: 'a' })], 0)
  replay()
  await live()
  replay()
  await live()
  assert.equal(db.db.prepare('SELECT COUNT(*) n FROM requests').get().n, 1)
  db.auxiliary({ ...aux, time, usage, auxKind: 'session-title', requestId: 'different' })
  replay()
  assert.equal(db.db.prepare('SELECT COUNT(*) n FROM requests').get().n, 2)
  db.replace(header, [e(0, 'session/title-llm-request', { usage })], 0)
  assert.equal(db.db.prepare('SELECT COUNT(*) n FROM requests').get().n, 2)
})
// Regrouping floating-point currency changes the last bit; integer counts stay exact.
function equivalent(a, b) {
  const normalize = (v) =>
    JSON.parse(
      JSON.stringify(v, (_, x) =>
        typeof x === 'number' && !Number.isInteger(x) ? Number(x.toPrecision(13)) : x,
      ),
    )
  assert.deepEqual(normalize(a), normalize(b))
}
test('view-specific queries match full results including hourly, scope, empty-provider and calendar filters', (t) => {
  const { db } = setup(t)
  db.replace(header, [e(0), e(1), e(2, 'compaction/summary', { usage })])
  db.replace(
    {
      ...header,
      id: 'child',
      origin: 'subagent',
      parentSession: 's',
      config: { provider: '', model: 'unknown' },
    },
    [e(0)],
  )
  for (const filters of [
    {},
    { scope: 'root' },
    { provider: '' },
    { hour: 10 },
    { workspace: header.cwd },
    { scope: 'children' },
    { session: 's' },
  ]) {
    const args = { ...range, ...filters, profile: '1', routes: '1', hourly: '1' },
      full = db.report(args)
    for (const view of [
      'overview',
      'models',
      'providers',
      'workspaces',
      'sessions',
      'habits',
      'overhead',
      'prices',
    ]) {
      const r = db.report({ ...args, view })
      equivalent([...r.missing].sort(), [...full.missing].sort())
      if (view === 'prices') continue
      equivalent(r.total, full.total)
      if (view === 'overview') {
        equivalent(r.days, full.days)
        equivalent(r.hours, full.hours)
      } else equivalent(r[view], full[view])
      if (view === 'habits') {
        for (const record of Object.values(full.habits.profile.records)) {
          if (record?.session)
            assert.equal(
              r.sessions.find((s) => s.key === record.session).label,
              full.sessions.find((s) => s.key === record.session).label,
            )
        }
      } else if (view !== 'sessions') assert.equal(r.sessions.length, 0)
    }
    const year = db.report({ ...filters, view: 'calendar', year: 2026, ...range })
    equivalent(year.days, full.days)
  }
  assert.ok(!reportQuery({ ...range, view: 'models' }).includes('hourly'))
})
test('worker uses a fresh consistent snapshot, status and cache after append and price writes', async (t) => {
  const { db } = setup(t)
  db.save('deepseek-flash', { input: 1, output: 4, cacheRead: 0, cacheWrite: 0, peak: 1 })
  db.replace(header, [e(0)])
  db.status.updated = Date.now()
  const reader = new ReportReader(db)
  t.after(() => reader.close())
  const run = operations(db, {}, null, reader)
  const query = { ...range, action: 'report' }
  const a = await run(query)
  assert.equal(a.total.requests, 1)
  db.replace(header, [e(0), e(1)])
  const b = await run(query)
  assert.equal(b.total.requests, 2)
  db.save('deepseek-flash', { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, peak: 1 })
  assert.equal((await run(query)).total.cost, 0)
  assert.ok(b.total.cost > 0)
  await assert.rejects(run({ ...query, from: 'not-a-day' }), /range/)
  assert.equal(JSON.parse(await usageTool(run).execute(query)).total.requests, 2)
  const original = db.reports.query.bind(db.reports)
  let calls = 0
  db.reports.query = (...a) => {
    calls++
    return original(...a)
  }
  db.report(query)
  db.report(query)
  assert.equal(calls, 1)
  db.report(query, new Map([[header.cwd, 'renamed']]))
  assert.equal(calls, 2)
})
test('one shared progress request, subscribers detach cleanly, busy polls do not invalidate cached data', async () => {
  let calls = 0
  const store = statusStore(async () => ({ revision: ++calls, busy: calls === 2 }))
  const stop = store.subscribe(() => {}),
    second = store.subscribe(() => {})
  try {
    await Promise.resolve()
    assert.equal(calls, 1)
    assert.equal(store.snapshot().revision, 1)
    await store.poll()
    assert.equal(store.snapshot().revision, 1)
    await store.poll()
    assert.equal(store.snapshot().revision, 3)
  } finally {
    stop()
    second()
  }
})

test('every split of a tool/attempt/route sequence matches a full rebuild, without retaining prompts', async (t) => {
  const { db } = setup(t)
  const list = [
    e(0, 'request/header', { model: 'glm-5.3', provider: 'custom' }),
    e(1, 'step/start', { turn: 1, step: 1 }),
    e(2, 'assistant/attempt', {
      turn: 1,
      step: 1,
      stream: [
        { type: 'chunk', time: time + 19, chunk: { type: 'text-delta', text: 'SENSITIVE' } },
        { type: 'chunk', chunk: { type: 'usage', usage } },
      ],
    }),
    e(3, 'assistant/message', { turn: 1, step: 1, usage }),
    e(4, 'tool/call', { callId: 'w', name: 'web_search', args: { q: 'SENSITIVE' } }),
    e(5, 'model/selection', { model: 'unknown' }),
    e(6, 'tool/error', { callId: 'w' }),
    e(7, 'turn/end'),
    e(8, 'session/title', { title: 'renamed' }),
    e(9, 'assistant/message', { usage, interrupted: true }),
    e(10, 'session/end-seed', { inherited: false }),
    e(11, 'compaction/summary', { usage }),
  ]
  const snap = () =>
    ['requests', 'web_calls'].map((table) => db.db.prepare(`SELECT * FROM ${table} ORDER BY seq`).all())
  db.replace(header, list)
  const expected = snap()
  for (let i = 1; i < list.length; i++) {
    const src = persistence(list.slice(0, i))
    await db.refresh(src, true)
    src.events = list
    src.revision++
    await db.refresh(src)
    assert.equal(db.status.errors, 0)
    assert.deepEqual(snap(), expected)
    assert.equal(db.known.get(header.id).title, 'renamed')
    assert.ok(!db.known.get(header.id).stamp.includes('SENSITIVE'))
  }
})
test('failure in an append rolls back rows and checkpoint and permits a retry', async (t) => {
  const { db } = setup(t)
  const src = persistence([e(0)])
  await db.refresh(src)
  const saved = db.known.get(header.id).stamp
  src.events.push(e(1), e(2))
  src.revision++
  db.db.exec(
    `CREATE TRIGGER simulate_failure BEFORE INSERT ON requests WHEN new.seq='2' BEGIN SELECT RAISE(ABORT,'fixture'); END`,
  )
  await db.refresh(src)
  assert.equal(db.status.errors, 1)
  assert.equal(db.known.get(header.id).stamp, saved)
  assert.equal(db.report(range).total.requests, 1)
  db.db.exec('DROP TRIGGER simulate_failure')
  await db.refresh(src)
  assert.equal(db.status.errors, 0)
  assert.equal(db.report(range).total.requests, 3)
})
test('worker cache invalidates after another SQLite connection commits, and a 20-row tool output never truncates the UI', async (t) => {
  const { db } = setup(t)
  db.status.updated = Date.now()
  const reader = new ReportReader(db)
  t.after(() => reader.close())
  const run = operations(db, {}, null, reader)
  const args = { action: 'report', ...range }
  assert.equal((await run(args)).total.requests, 0)
  const other = new Ledger(dirname(db.path))
  try {
    for (let i = 0; i < 31; i++) other.replace({ ...header, id: 's' + i }, [e(0)])
  } finally {
    other.close()
  }
  const tool = JSON.parse(await usageTool(run).execute(args))
  assert.equal(tool.sessions.length, 20)
  assert.equal(tool.sessionsCount, 31)
  assert.equal((await run(args)).sessions.length, 31)
})

test('file-backed checkpoints accept growth, avoid reopening unmodified files, and roll back if migration is required', async (t) => {
  const { db, restart } = setup(t)
  const src = persistence([e(0), e(1)])
  const file = join(dirname(db.path), 'local.jsonl')
  writeFileSync(file, 'row1\nrow2\n')
  src.list = async () => [
    {
      header,
      location: { kind: 'jsonl', path: file },
      sizeBytes: statSync(file).size,
      revision: src.revision,
      formatStatus: src.formatStatus,
    },
  ]
  await db.refresh(src)
  const next = restart()
  await next.refresh(src)
  assert.deepEqual(src.reads, [0])
  appendFileSync(file, 'row3\n')
  src.events.push(e(2))
  src.revision++
  await next.refresh(src)
  assert.deepEqual(src.reads, [0, 1])
  assert.equal(next.report(range).total.requests, 3)
  src.formatStatus = 'migration-required'
  src.revision++
  await next.refresh(src)
  assert.equal(next.status.lastError, 'migration')
  assert.equal(next.report(range).total.requests, 3)
  src.formatStatus = 'current'
  src.events = [e(0)]
  writeFileSync(file, 'row1\n')
  src.revision++
  await next.refresh(src)
  assert.equal(next.report(range).total.requests, 1)
  assert.equal(src.reads.at(-1), 0)
})
test('more than 16 distinct reports evict older cached results, and a midnight change invalidates today', (t) => {
  const { db } = setup(t)
  db.replace(header, [e(0)])
  const first = db.report(range)
  for (let i = 0; i < 21; i++) db.report({ ...range, provider: String(i) })
  assert.equal(db.reports.cache.size, 16)
  assert.notEqual(db.report(range).total, first.total)
  const clock = t.mock.method(Date, 'now', () => time)
  assert.equal(db.report({ action: 'today' }).total.requests, 1)
  clock.mock.mockImplementation(() => time + 86400000)
  assert.equal(db.report({ action: 'today' }).total.requests, 0)
})

test('existing databases without checkpoints rebuild safely and keep historical auxiliary usage', async (t) => {
  const { db, restart } = setup(t)
  db.replace(header, [e(0)], 0, 'legacy-file-stamp')
  db.auxiliary({
    sessionId: 's',
    time,
    requestId: 'past',
    provider: 'demo',
    model: 'deepseek-flash',
    auxKind: 'session-title',
    usage,
  })
  db.db.exec('DROP TABLE replay_aux')
  const next = restart(),
    src = persistence([e(0), e(1)])
  await next.refresh(src)
  assert.equal(next.report(range).total.requests, 3)
  assert.equal(next.report(range).habits.requests, 2)
  assert.equal(next.report(range).overheadTotal.requests, 1)
  assert.deepEqual(src.reads, [0])
})
test('response errors do not leak database contents and production routes run asynchronously', async (t) => {
  const { db } = setup(t)
  db.replace(header, [e(0)])
  db.status.updated = Date.now()
  const reader = new ReportReader(db)
  t.after(() => reader.close())
  const run = operations(db, {}, null, reader)
  const call = async (q) => {
    const reply = {
      statusCode: 200,
      setHeader() {},
      end(value) {
        this.data = JSON.parse(value)
      },
    }
    await handler(run)({ method: 'GET', url: '/usage-prism?' + q }, reply)
    return reply
  }
  const initial = await call('action=status')
  assert.equal(initial.statusCode, 200)
  assert.equal(initial.data.revision, db.version)
  const report = await call('action=report&view=overview&from=2026-04-20')
  assert.equal(report.data.total.requests, 1)
  const invalid = await call('action=report&view=overview&from=incorrect')
  assert.equal(invalid.statusCode, 400)
  assert.deepEqual(invalid.data, { error: 'range' })
  await reader.close()
  assert.deepEqual((await call('action=today')).data, { error: 'internal' })
})
