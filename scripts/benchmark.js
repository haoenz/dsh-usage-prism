// Run manually: node --expose-gc scripts/benchmark.js. No user data is read.
import { Ledger, dayOf } from '../src/server/ledger.js'
import { ReportReader } from '../src/server/reader.js'
import { mkdtempSync, rmSync, realpathSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, dirname, basename } from 'node:path'
import assert from 'node:assert/strict'
const base = realpathSync(tmpdir()),
  path = mkdtempSync(join(base, 'prism-bench-'))
const db = new Ledger(path),
  sql = db.db,
  reader = new ReportReader(db)
const start = Date.parse('2026-01-01T00:00:00+08:00'),
  day = 86400000
try {
  const models = ['deepseek-flash', 'glm-5.3', 'kimi-k3', 'gpt-6.3-astra']
  function fill(n) {
    sql.exec('BEGIN; DELETE FROM requests; DELETE FROM sessions;')
    const s = sql.prepare('INSERT INTO sessions VALUES(?,?,?,?,?)'),
      r = sql.prepare('INSERT INTO requests VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)')
    for (let i = 0; i < n / 20; i++) {
      const id = 'session-' + i,
        d = i % 350,
        model = models[Math.floor(i / 7) % 4]
      s.run(id, '/demo/' + (i % 17), 'Example session ' + i, '', '')
      for (let j = 0; j < 20; j++) {
        let t = start + d * day + ((i * 37 + j * 3) % 1440) * 60000,
          h = (Math.floor(t / 3600000) + 8) % 24
        r.run(
          id,
          '' + j,
          t,
          dayOf(t),
          +(h >= 9 && h < 12),
          'p' + (i % 3),
          model,
          'request',
          1024,
          4096,
          0,
          150,
          3000,
          100,
        )
      }
    }
    sql.exec('COMMIT')
  }
  const month = { from: '2026-11-17', to: '2026-12-16' },
    year = { year: '2026' },
    full = { from: '2026-01-01', to: '2026-12-16' }
  fill(100000)
  const time = async (args) => {
    const start = performance.now()
    const result = await reader.read(args, new Map())
    const size = Buffer.byteLength(JSON.stringify(result))
    return { ms: performance.now() - start, size }
  }
  const median = (a) => a.sort((x, y) => x - y)[2].toFixed(2)
  console.log('100,000 requests / 5000 sessions. Median of 5; includes worker messaging and JSON, not HTTP.')
  const samples = []
  for (const [view, range] of Object.entries({
    overview: { ...month, routes: '1' },
    calendar: year,
    sessions: month,
    habits: { ...month, profile: '1', routes: '1' },
    'full history': { ...full, view: 'habits', profile: '1', routes: '1' },
    'one day': { from: month.to, view: 'overview', routes: '1', hourly: '1' },
  })) {
    const args = { view, ...range }
    await time(args)
    const cold = [],
      hot = []
    let size
    for (let k = 0; k < 5; k++) {
      db.revision++
      global.gc?.()
      const a = await time(args),
        b = await time(args)
      cold.push(a.ms)
      hot.push(b.ms)
      size = a.size
    }
    samples.push({ view, uncachedMs: median(cold), cachedMs: median(hot), KiB: Math.round(size / 1024) })
  }
  console.table(samples)
} finally {
  await reader.close()
  db.close()
  assert.equal(dirname(realpathSync(path)), base)
  assert.match(basename(path), /^prism-bench-[a-zA-Z0-9]+$/)
  rmSync(path, { recursive: true })
}
