import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, dirname, basename } from 'node:path'
import { Ledger } from '../src/server/ledger.js'
import { ReportReader } from '../src/server/reader.js'
import { operations } from '../src/server/index.js'
import { clock, beijing } from '../src/shared/time-zones.js'
import { readZones } from '../src/client/zone-controls.js'
const ny = 'America/New_York',
  header = { id: 'sample', cwd: '/sample' }
const time = Date.parse('2026-12-17T02:04Z')
const event = (seq, time) => ({
  seq,
  time,
  type: 'compaction/summary',
  data: {
    model: 'unit',
    provider: 'test',
    usage: { inputTokens: 1000000, outputTokens: 0, cacheReadTokens: 0, cacheWriteTokens: 0 },
  },
})
function fixture(t, times = [time]) {
  const dir = mkdtempSync(join(tmpdir(), 'prism-zones-'))
  const db = new Ledger(dir)
  t.after(() => {
    db.close()
    assert.equal(dirname(dir), tmpdir())
    assert.match(basename(dir), /^prism-zones-/)
    rmSync(dir, { recursive: true })
  })
  db.save('unit', { input: 1, output: 1, cacheRead: 0, cacheWrite: 0, peak: 2 })
  db.replace(
    header,
    times.map((ms, i) => event(i + 1, ms)),
    0,
  )
  return db
}
test('same instant: reporting changes the day, only billing changes the peak and holiday', (t) => {
  const db = fixture(t),
    q = { from: '2026-12-16', timeZone: ny, profile: '1', hour: 21 }
  assert.equal(db.report(q).total.cost, 2)
  assert.equal(db.report({ ...q, billingZone: ny }).total.cost, 1)
  assert.equal(db.report({ ...q, billingZone: ny }).habits.peak, 0)
  assert.equal(db.report(q).habits.peak, 1)
  assert.equal(db.report({ ...q, timeZone: beijing }).total.requests, 0)
  db.holidays.add('2026-12-17')
  db.revision++
  assert.equal(db.report(q).total.cost, 1)
  assert.equal(db.report({ ...q, view: 'sessions', workspace: '/sample', model: 'unit' }).sessions.length, 1)
  assert.throws(() => db.report({ ...q, timeZone: 'Mars/Phobos' }), /timezone/)
  assert.throws(() => db.report({ ...q, billingZone: 'invalid' }), /timezone/)
})
test('today, empty days, calendar year and streak follow reporting midnight', (t) => {
  const jan = Date.parse('2026-01-01T03:00Z')
  const db = fixture(t, [jan, jan - 86400000])
  t.mock.method(Date, 'now', () => jan)
  db.status.updated = jan
  const run = operations(db, {}),
    q = { timeZone: ny }
  assert.equal(run({ action: 'today', ...q }).total.requests, 1)
  assert.equal(run({ action: 'today', timeZone: 'UTC' }).total.requests, 1)
  const report = db.report({ ...q, allTime: true })
  assert.deepEqual([report.from, report.to, report.habits.streak], ['2025-12-30', '2025-12-31', 2])
  assert.equal(db.report({ ...q, view: 'calendar', year: 2026 }).previousYear, 2025)
  assert.equal(db.report({ ...q, view: 'calendar', year: 2025 }).days.length, 2)
  assert.equal(db.report({ ...q, from: '2026-01-01' }).total.requests, 0)
})
test('spring gaps, repeated fall hours, half-hour DST and quarter-hour offsets', (t) => {
  const db = fixture(
    t,
    ['2026-03-08T06:55Z', '2026-03-08T07:05Z', '2026-11-01T05:30Z', '2026-11-01T06:30Z'].map(Date.parse),
  )
  const q = { timeZone: ny, hourly: 'trend', from: '2026-03-08' }
  assert.deepEqual(
    db
      .report(q)
      .hours.map((r) => r.hour)
      .sort(),
    [1, 3],
  )
  assert.deepEqual(
    db.report({ ...q, from: '2026-11-01' }).hours.map((r) => [r.hour, r.requests]),
    [[1, 2]],
  )
  const lord = clock('Australia/Lord_Howe')
  assert.equal(lord(Date.parse('2026-10-03T15:29Z')).hour, 1)
  assert.equal(lord(Date.parse('2026-10-03T15:30Z')).hour, 2)
  assert.equal(clock('Asia/Kathmandu')(time).block, 4)
})
test('read-only worker, prices, web counts, hourly drill and calendar ranges share zone parameters', async (t) => {
  const db = fixture(t)
  db.replace(
    header,
    [
      event(1, time),
      { type: 'tool/call', seq: 2, time, data: { callId: 'c', name: 'web_search' } },
      { type: 'tool/result', seq: 3, time, data: { message: { source: { callId: 'c' } } } },
    ],
    0,
  )
  const reader = new ReportReader(db)
  try {
    const q = { timeZone: ny, from: '2026-12-16', provider: 'test' }
    assert.equal((await reader.read({ ...q, view: 'habits', profile: '1', hour: 21 })).habits.requests, 1)
    assert.equal((await reader.read({ ...q, view: 'overview', year: 2025, hourly: true })).hours[0].hour, 21)
    assert.deepEqual((await reader.read({ ...q, view: 'prices', hour: 21 })).missing, [])
    assert.equal((await reader.read({ ...q, provider: undefined })).web[0].calls, 1)
  } finally {
    await reader.close()
  }
})
test('automatic reporting and independent billing defaults survive invalid browser settings', () => {
  const defaults = { timeZone: '', billingZone: beijing }
  assert.deepEqual(
    readZones(() => null),
    defaults,
  )
  assert.deepEqual(
    readZones(() => JSON.stringify({ timeZone: ny, billingZone: 'UTC' })),
    { timeZone: ny, billingZone: 'UTC' },
  )
  assert.deepEqual(
    readZones(() => '{'),
    defaults,
  )
  assert.deepEqual(
    readZones(() => {
      throw Error('unavailable')
    }),
    defaults,
  )
})
test('legacy web rows remain readable until their timestamps are backfilled', (t) => {
  const db = fixture(t)
  db.db.exec(
    `ALTER TABLE web_calls DROP COLUMN time; INSERT INTO web_calls VALUES('sample','2','2026-12-17','unit','test','web_search',0);UPDATE sessions SET stamp='before'`,
  )
  const migrated = new Ledger(dirname(db.path))
  try {
    assert.equal(migrated.known.get('sample').stamp, '')
    assert.equal(migrated.report({ from: '2026-12-17', timeZone: ny }).web[0].calls, 1)
    assert.equal(migrated.report({ from: '2026-12-16', timeZone: ny }).total.requests, 1)
  } finally {
    migrated.close()
  }
})
