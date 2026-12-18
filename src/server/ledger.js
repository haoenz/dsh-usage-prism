import { defaults, validateRules } from './catalog.js'
import { DatabaseSync } from 'node:sqlite'
import { join } from 'node:path'
import { extract, normalizeUsage } from './events.js'
import { Pricing } from './pricing.js'
import { Synchronizer } from './sync.js'
import { Reports, dayOf, atPeak, fields } from './reports.js'
export { activeStreak, dayOf } from './reports.js'
export function auxiliaryKind(purpose) {
  if (purpose === 'web-search' || purpose === 'deepseek-search' || purpose === 'search') return 'search'
  if (purpose === 'session-title') return 'title'
  return ['auto-review', 'timeline-report', 'translation'].includes(purpose) ? purpose : 'aux'
}

export class Ledger {
  sync = new Synchronizer()
  revision = 0
  pricesRevision = 0
  get status() {
    return this.sync.status
  }
  get rates() {
    return this.pricing.rates
  }
  get holidays() {
    return this.pricing.holidays
  }
  constructor(dir) {
    this.pricing = new Pricing(dir)
    this.path = join(dir, 'usage.sqlite')
    this.db = new DatabaseSync(this.path)
    this.db.exec(`PRAGMA busy_timeout=3000; PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON;
      CREATE TABLE IF NOT EXISTS sessions(id TEXT PRIMARY KEY, workspace TEXT, title TEXT, parent TEXT, stamp TEXT);
      CREATE TABLE IF NOT EXISTS requests(
        session TEXT REFERENCES sessions(id), seq TEXT, time INTEGER, day TEXT, peak INTEGER,
        provider TEXT, model TEXT, kind TEXT, input INTEGER, cacheRead INTEGER, cacheWrite INTEGER, output INTEGER,
        latency INTEGER, firstToken INTEGER, PRIMARY KEY(session,seq)) WITHOUT ROWID;
      CREATE INDEX IF NOT EXISTS by_day ON requests(day);
      CREATE TABLE IF NOT EXISTS subagents(session TEXT PRIMARY KEY REFERENCES sessions(id));
      CREATE TABLE IF NOT EXISTS web_calls(session TEXT REFERENCES sessions(id), seq TEXT, day TEXT,
        model TEXT, provider TEXT, tool TEXT, failed INTEGER,time INTEGER, PRIMARY KEY(session,seq)) WITHOUT ROWID;
      CREATE TABLE IF NOT EXISTS replay_aux(session TEXT,seq TEXT,requestId TEXT,live TEXT,PRIMARY KEY(session,seq), UNIQUE(session,live)) WITHOUT ROWID;
 CREATE TABLE IF NOT EXISTS metadata(key TEXT PRIMARY KEY, value INTEGER);`)
    // Older web event rows only stored the Beijing date. Re-read just their source logs once.
    if (
      !this.db
        .prepare('PRAGMA table_info(web_calls)')
        .all()
        .some((c) => c.name === 'time')
    ) {
      this.transaction(() => {
        this.db.exec(`ALTER TABLE web_calls ADD COLUMN time INTEGER;
           UPDATE sessions SET stamp='' WHERE id IN (SELECT session FROM web_calls);`)
      })
    }
    this.db.prepare('INSERT OR IGNORE INTO metadata VALUES(?,?)').run('auxImportBefore', Date.now())
    this.session = this.db.prepare(`INSERT INTO sessions VALUES (?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET
      workspace=excluded.workspace,title=excluded.title,parent=excluded.parent,stamp=excluded.stamp`)
    this.remove = this.db.prepare("DELETE FROM requests WHERE session=? AND seq NOT LIKE 'aux:%'")
    this.put = this.db.prepare('INSERT INTO requests VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)')
    this.known = this.db.prepare('SELECT stamp,title FROM sessions WHERE id=?')
    this.clearWeb = this.db.prepare('DELETE FROM web_calls WHERE session=?')
    this.web = this.db.prepare('INSERT INTO web_calls VALUES(?,?,?,?,?,?,?,?)')
    this.markAgent = this.db.prepare('INSERT OR IGNORE INTO subagents VALUES(?)')
    this.clearAgent = this.db.prepare('DELETE FROM subagents WHERE session=?')
    const stored = this.db.prepare("SELECT value FROM metadata WHERE key='prism-rules'").get()
    this.rules = stored ? validateRules(JSON.parse(stored.value)) : defaults
    this.pricing.merge(this.rules)
    this.reports = new Reports(this.db)
    this.external = this.db.prepare('PRAGMA data_version')
  }
  get version() {
    return `${this.revision}:${this.external.get().data_version}`
  }
  get context() {
    return {
      revision: this.revision,
      rates: this.rates,
      rules: this.rules,
      tariffs: this.pricing.community.feed?.prices,
      holidays: this.holidays,
      status: { ...this.status, warning: this.pricing.warning },
    }
  }
  syncPrices(first = false, load) {
    // Commit the attempt before I/O, even if the network fails or DSH is restarted.
    const claimed = this.db
      .prepare("INSERT OR IGNORE INTO metadata VALUES('community-initial', ?)")
      .run(Date.now()).changes
    if (first && (!claimed || this.pricing.community.feed))
      return Promise.resolve(this.pricing.community.status)
    return this.pricing.community.sync(() => {
      this.pricing.merge()
      this.pricesRevision++
      this.revision++
    }, load)
  }
  saveRules(rules, previous) {
    if (JSON.stringify(previous) !== JSON.stringify(this.rules)) throw Error('pricing-changed')
    const next = validateRules(rules)
    this.db.prepare("INSERT OR REPLACE INTO metadata VALUES('prism-rules',?)").run(JSON.stringify(next))
    this.rules = next
    this.pricing.merge(next)
    this.revision++
    this.pricesRevision++
    return next
  }
  resetPrice(model) {
    const result = this.pricing.reset(model)
    this.pricesRevision++
    this.revision++
    return result
  }
  save(model, rate) {
    const result = this.pricing.save(model, rate)
    this.pricesRevision++
    this.revision++
    return result
  }
  report(args, names) {
    return this.reports.report(args, names, this.context)
  }
  refresh(source, force = false) {
    return this.sync.refresh(this, source, force)
  }
  close() {
    this.pricing.community.controller?.abort()
    this.sync.controller.abort()
    this.db.close()
  }
  transaction(fn) {
    this.db.exec('BEGIN IMMEDIATE')
    try {
      const changed = fn()
      this.db.exec('COMMIT')
      if (changed) this.revision++
      return changed
    } catch (e) {
      this.db.exec('ROLLBACK')
      throw e
    }
  }
  // A replay may arrive before or after the corresponding live record.
  // Prefer a shared request ID. Without one, require the exact timestamp, route and usage.
  // Never merge on token count alone. Keep the live row through a forced rescan.
  reconcile(session, seq) {
    const pair = this.db
      .prepare(
        `SELECT e.seq AS recorded,l.seq AS live
 FROM replay_aux e JOIN requests r ON r.session=e.session AND r.seq=e.seq
 JOIN requests l ON l.session=e.session AND l.seq LIKE 'aux:%' AND l.kind=r.kind
 WHERE e.session=? AND (e.seq=? OR l.seq=?) AND e.live IS NULL
 AND NOT EXISTS(SELECT 1 FROM replay_aux used WHERE used.session=e.session AND used.live=l.seq)
 AND ((e.requestId IS NOT NULL AND l.seq='aux:'||e.requestId) OR
 (e.requestId IS NULL AND l.time=r.time AND l.model=r.model AND l.provider=r.provider
 AND l.input=r.input AND l.output=r.output AND l.cacheRead=r.cacheRead AND l.cacheWrite=r.cacheWrite)) LIMIT 1`,
      )
      .get(session, seq, seq)
    if (pair) {
      this.db
        .prepare('UPDATE replay_aux SET live=? WHERE session=? AND seq=?')
        .run(pair.live, session, pair.recorded)
      this.db.prepare('DELETE FROM requests WHERE session=? AND seq=?').run(session, pair.recorded)
    }
  }
  auxiliary({ sessionId, requestId, time, model, provider, usage, auxKind }) {
    if (!requestId || !Number.isSafeInteger(time) || time < 0 || typeof model !== 'string') return false
    const normalized = normalizeUsage(usage)
    if (!normalized) return false
    const counts = fields.map((k) => normalized[k])
    if (!counts.some(Boolean)) return false
    const id = sessionId || 'unlinked',
      seq = 'aux:' + requestId
    return this.transaction(() => {
      this.db.prepare("INSERT OR IGNORE INTO sessions VALUES (?,'','','','')").run(id)
      const added =
        this.db
          .prepare('INSERT OR IGNORE INTO requests VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)')
          .run(
            id,
            seq,
            time,
            dayOf(time),
            atPeak(time),
            provider || '',
            model,
            auxiliaryKind(auxKind),
            ...counts,
            null,
            null,
          ).changes > 0
      if (added) this.reconcile(id, seq)
      return added
    })
  }
  replace(header, events, inherited, stamp = '') {
    this.writeBatch(header, extract(events, header, inherited), stamp, false)
  }
  writeBatch(header, { rows, title, webCalls }, stamp, append) {
    const parent = header.parentSession
    const titleChanged = append && this.known.get(header.id)?.title !== title
    this.transaction(() => {
      this.session.run(
        header.id,
        header.cwd ?? '',
        title || '',
        typeof parent === 'string' ? parent : (parent?.id ?? parent?.sessionId ?? ''),
        stamp,
      )
      if (!append) {
        this.remove.run(header.id)
        if (header.origin === 'subagent') this.markAgent.run(header.id)
        else this.clearAgent.run(header.id)
        this.clearWeb.run(header.id)
        this.db.prepare('DELETE FROM replay_aux WHERE session=?').run(header.id)
      }
      for (const r of webCalls)
        this.web.run(header.id, r.seq, dayOf(r.time), r.model, r.provider, r.tool, Number(r.failed), r.time)
      for (const r of rows) {
        const kind = r.interrupted ? 'interrupted' : r.failed ? 'attempt' : r.category || r.kind
        this.put.run(
          header.id,
          String(r.seq),
          r.time,
          dayOf(r.time),
          atPeak(r.time),
          r.provider,
          r.model,
          kind,
          r.input,
          r.cacheRead,
          r.cacheWrite,
          r.output,
          r.latencyMs ?? null,
          r.firstTokenMs ?? null,
        )
        if (r.kind === 'aux') {
          this.db
            .prepare('INSERT INTO replay_aux VALUES(?,?,?,NULL)')
            .run(header.id, String(r.seq), typeof r.requestId === 'string' ? r.requestId : null)
          this.reconcile(header.id, String(r.seq))
        }
      }
      return !append || !!(rows.length || webCalls.length) || titleChanged
    })
  }
}
