import { matchedId } from './catalog.js'
import { tariff } from './community.js'
import { habitProfile } from './habit-profile.js'
import { beijing, clock, zoneName, shiftDay } from '../shared/time-zones.js'
export const fields = ['input', 'cacheRead', 'cacheWrite', 'output']
export const dayOf = (time) => new Date(time + 8 * 3600000).toISOString().slice(0, 10)
export function atPeak(time) {
  const date = new Date(time + 8 * 3600000)
  const h = date.getUTCHours(),
    d = date.getUTCDay()
  return Number(d >= 1 && d <= 5 && ((h >= 9 && h < 12) || (h >= 14 && h < 18)))
}
function validDate(s) {
  return (
    typeof s === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(s) &&
    Number.isFinite(Date.parse(s)) &&
    dayOf(Date.parse(s)) === s
  )
}
function sum() {
  return {
    requests: 0,
    tokens: 0,
    input: 0,
    output: 0,
    cacheRead: 0,
    cacheWrite: 0,
    cost: 0,
    generated: 0,
    ms: 0,
    unpriced: 0,
  }
}
const unbilled = { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, peak: 1 }
const shanghaiHour = '(CAST(r.time/3600000 AS INTEGER)+8)%24'
function trendSum(date) {
  return { date, ...sum(), costs: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 } }
}
function addTrend(bucket, row, amount, rate, multiplier) {
  add(bucket, row, amount)
  if (rate) for (const k of fields) bucket.costs[k] += (row[k] * rate[k] * multiplier) / 1e6
}
function add(dest, row, amount) {
  for (const k of fields) {
    dest[k] += row[k]
    dest.tokens += row[k]
  }
  dest.requests += row.requests
  dest.cost += amount ?? 0
  if (amount == null) dest.unpriced += row.requests
  dest.generated += row.generated
  dest.ms += row.ms
}
function group(map, key, label, row, amount, detail = '') {
  if (!map.has(key)) map.set(key, { key, label, detail, ...sum() })
  add(map.get(key), row, amount)
}
const sorted = (map) => [...map.values()].sort((a, b) => b.cost - a.cost || b.tokens - a.tokens)
function workspaceTitle(path, names) {
  return names.get(path) || path.split(/[\\/]/).filter(Boolean).at(-1) || ''
}

export function activeStreak(days, now = Date.now()) {
  const active = new Set(days)
  const end = active.has(dayOf(now)) ? now : now - 86400000
  let streak = 0
  while (active.has(dayOf(end - streak * 86400000))) streak++
  return streak
}

function amountOf(row, rate, multiplier) {
  return rate ? (fields.reduce((s, k) => s + row[k] * rate[k], 0) * multiplier) / 1e6 : null
}

// Stop at the first inactive day, rather than scanning years of older requests.
function currentStreak(reports, completed) {
  const { db, today, localDays } = reports
  const statement = db.prepare(
    localDays
      ? `SELECT 1 FROM requests WHERE day BETWEEN ? AND ? AND ${completed} AND prism_day(time)=? LIMIT 1`
      : `SELECT 1 FROM requests WHERE day=? AND ${completed} LIMIT 1`,
  )
  function active(offset) {
    const date = shiftDay(today, -offset)
    return localDays ? statement.get(shiftDay(date, -1), shiftDay(date, 1), date) : statement.get(date)
  }
  const end = active(0) ? 0 : 1
  let length = 0
  while (active(end + length)) length++
  return length
}
function habitsOf(reports, source, params, from, to, expanded) {
  const hourSQL = reports.localDays ? 'prism_hour(r.time)' : shanghaiHour
  const block = reports.localDays ? 'prism_block(r.time)' : 'CAST(r.time/600000 AS INTEGER)%6'
  const completed = "kind IN ('request','compaction')"
  const db = reports.db
  const streak = (reports.streak ??= currentStreak(reports, completed))
  const hours = Array(24).fill(0),
    models = new Map()
  let requests = 0,
    children = 0,
    weekdays = 0,
    eligible = 0,
    peak = 0
  const extra = expanded
    ? `session, ${block} AS block,
    SUM(input) input,SUM(output) output,SUM(cacheRead) cacheRead,SUM(cacheWrite) cacheWrite,`
    : ''
  const rows = db
    .prepare(
      `SELECT day, ${hourSQL} AS hour, model, peak, ${reports.tariffColumn} AS tariffId, ${extra}
    COUNT(*) AS n, SUM(session IN (SELECT session FROM subagents)) AS children
    ${source} AND ${completed} AND day BETWEEN ? AND ? GROUP BY day,hour,model,peak,tariffId
    ${expanded ? ',block,session ORDER BY day,hour,block,session,model' : ''}`,
    )
    .iterate(...params, from, to)
  function accumulate(r) {
    requests += r.n
    children += r.children
    hours[r.hour] += r.n
    models.set(r.model, (models.get(r.model) || 0) + r.n)
    const day = new Date(r.day).getUTCDay()
    if (day > 0 && day < 6) weekdays += r.n
    const rate = reports.rate(r)
    if (rate?.eligible || rate?.peak > 1) {
      eligible += r.n
      if (rate.high || reports.multiplier(r, rate) > 1) peak += r.n
    }
  }
  // Consume a statement once, without retaining the complete history in JS.
  let profile
  if (expanded) {
    profile = habitProfile(rows, from, to, (r) => {
      accumulate(r)
      const rate = reports.rate(r)
      return amountOf(r, rate, reports.multiplier(r, rate))
    })
  } else for (const r of rows) accumulate(r)
  // Rolling three-hour windows can span midnight. Ties go to the earliest start.
  const windows = hours.map((n, i) => n + hours[(i + 1) % 24] + hours[(i + 2) % 24])
  const best = Math.max(...windows)

  return {
    ...(expanded ? { profile } : {}),
    streak,
    hours,
    requests,
    children,
    weekdays,
    eligible,
    peak,
    start: requests ? windows.indexOf(best) : null,
    best,
    model: [...models].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null,
  }
}

export class Reports {
  cache = new Map()
  constructor(db) {
    this.db = db
    this.version = db.prepare('PRAGMA data_version')
    // Pick the rate before SQL aggregation: two requests in the same hour may
    // belong to different context tiers or historical periods.
    db.function('prism_rate', (model, time, size, provider) => {
      if (this.excluded.has(provider)) return -1
      const entry = this.lookup(model)
      return entry?.key ? tariff(entry, time, size, this.billing) : 0
    })
    db.function('prism_day', (time) => this.local(time).day)
    db.function('prism_hour', (time) => this.local(time).hour)
    db.function('prism_block', (time) => this.local(time).block)
    db.function('prism_peak', (time) => {
      const b = this.billing(time)
      return Number(b.peak && !this.holidays.has(b.day))
    })
  }
  configure(timeZone = beijing, billingZone = beijing) {
    if (this.statsZone === timeZone && this.priceZone === billingZone) return
    const stats = zoneName(timeZone),
      billing = zoneName(billingZone)
    this.local = clock(stats)
    this.billing = stats === billing ? this.local : clock(billing)
    this.localDays = stats !== beijing
    this.localized = this.localDays || billing !== beijing
    this.statsZone = timeZone
    this.priceZone = billingZone
  }
  lookup(name) {
    return this.rates.get(matchedId(name, this.rates, this.stripPrefix))
  }
  rate(row) {
    if (row.tariffId === -1) return unbilled
    return row.tariffId ? this.tariffs[row.tariffId] : this.lookup(row.model)
  }
  multiplier(row, rate) {
    return !row.tariffId && row.peak && (this.localized || !this.holidays.has(row.day)) ? rate?.peak : 1
  }
  get tariffColumn() {
    return this.tariffs || this.excluded.size
      ? 'prism_rate(r.model,r.time,r.input+r.cacheRead,r.provider)'
      : '0'
  }
  // Keep the indexed precomputed path when using the original Shanghai calendar.
  // For other calendars the exact day can only differ from the indexed day by one.
  source(filters, params, lo, hi) {
    if (!this.localized) return `FROM requests r ${filters}`
    const date = this.localDays ? 'prism_day(time)' : 'day'
    let bounds = ''
    if (lo && this.localDays) {
      bounds = 'WHERE day BETWEEN ? AND ?'
      params.unshift(shiftDay(lo, -1), shiftDay(hi, 1))
    }
    return `FROM (SELECT session,seq,time,${date} AS day,prism_peak(time) AS peak,provider,model,kind,input,cacheRead,cacheWrite,output,latency,firstToken FROM requests ${bounds}) r ${filters}`
  }
  // Invalidate on local writes, external commits, a reporting date boundary or a workspace rename.
  report(args = {}, names = new Map(), context) {
    const { rates, holidays, revision, status } = context
    this.configure(args.timeZone, args.billingZone)
    this.today = this.local(Date.now()).day
    const generation = JSON.stringify([
      revision,
      this.version.get().data_version,
      this.today,
      this.statsZone,
      this.priceZone,
    ])
    if (this.generation !== generation) {
      this.generation = generation
      this.cache.clear()
      this.routes = null
      this.streak = null
      this.weight = 0
    }
    this.stripPrefix = context.rules?.stripPrefix
    this.excluded = new Set(context.rules?.excluded)
    this.tariffs = context.tariffs
    this.rates = rates
    this.holidays = holidays
    const key = JSON.stringify([args, [...names]])
    let entry = this.cache.get(key)
    if (!entry) {
      const value = this.query(args, names)
      const weight = (JSON.stringify(value).length + key.length) * 2
      entry = { value, weight }
      const budget = 8 * 1024 * 1024
      if (weight <= budget) {
        while (this.cache.size >= 16 || this.weight + weight > budget) {
          const k = this.cache.keys().next().value
          this.weight -= this.cache.get(k).weight
          this.cache.delete(k)
        }
        this.cache.set(key, entry)
        this.weight += weight
      }
    } else {
      this.cache.delete(key)
      this.cache.set(key, entry)
    }
    return entry.value.hours && !entry.value.total ? entry.value : { ...entry.value, status: { ...status } }
  }
  query(
    {
      view,
      from,
      to,
      allTime,
      year,
      model,
      workspace,
      provider,
      scope,
      action,
      hourly,
      hour,
      routes,
      profile,
      session,
    } = {},
    names = new Map(),
  ) {
    if (view === 'catalog')
      return {
        history: this.db
          .prepare('SELECT DISTINCT model,provider FROM requests UNION SELECT model,provider FROM web_calls')
          .all(),
      }
    const history = allTime === true || allTime === '1'
    if (history && (from !== undefined || to !== undefined || hour != null)) throw Error('range')
    if (from === undefined) from = this.today
    const hourSQL = this.localDays ? 'prism_hour(r.time)' : shanghaiHour
    if (to === undefined) to = from
    if (
      !validDate(from) ||
      !validDate(to) ||
      from > to ||
      Date.parse(to) - Date.parse(from) > 3660 * 86400000
    )
      throw Error('range')
    if (year && !/^\d{4}$/.test(year)) throw Error('year')
    if (hour != null && (from !== to || !/^(?:[0-9]|1[0-9]|2[0-3])$/.test(hour))) throw Error('hour')
    const trendOnly = hourly === 'trend' && !year && hour == null
    const byHour = trendOnly || hourly === '1' || hourly === true || hour != null
    const calendar = view === 'calendar',
      detailed = !view && action !== 'today' && !trendOnly
    const full = detailed || view === 'sessions'
    const overheadView = detailed || view === 'overhead'
    const wantsDays = detailed || view === 'overview' || calendar
    if (calendar && !year) throw Error('year')
    const needJoin = full || !!workspace || scope === 'children' || scope === 'root' || view === 'workspaces'
    let filters = (needJoin ? 'JOIN sessions ON sessions.id=r.session ' : '') + 'WHERE 1=1'
    const params = []
    if (scope === 'children') filters += " AND parent<>''"
    if (scope === 'root') filters += " AND parent='' AND session<>'unlinked'"
    if (model) {
      filters += ' AND model=?'
      params.push(model)
    }
    if (workspace) {
      filters += ' AND workspace=?'
      params.push(workspace)
    }
    if (provider != null) {
      filters += ' AND provider=?'
      params.push(provider)
    }
    if (session) {
      filters += ' AND r.session=?'
      params.push(session)
    }
    const source = this.source(filters, params)
    if (history) {
      // Resolve on every refresh so imported history and changed filters take effect.
      from =
        this.db.prepare(`SELECT day ${source} AND day<=? ORDER BY day LIMIT 1`).get(...params, to)?.day ?? to
    }
    const start = year ? `${year}-01-01` : from,
      end = year ? `${year}-12-31` : to
    const queryParams = [...params]
    const ranged = this.source(
      filters,
      queryParams,
      calendar ? start : from < start ? from : start,
      calendar ? end : to > end ? to : end,
    )
    if (view === 'prices') {
      const rows = this.db
        .prepare(
          `SELECT DISTINCT model ${ranged} AND day BETWEEN ? AND ? ${hour != null ? ' AND ' + hourSQL + '=?' : ''} ORDER BY model`,
        )
        .all(...queryParams, from, to, ...(hour != null ? [Number(hour)] : []))
      return { missing: rows.map((r) => r.model).filter((model) => !this.lookup(model)) }
    }

    // Seek to the closest matching day outside the displayed year, independent of the trend range.
    const adjacentYear = (edge, order, boundary) => {
      const row = this.db
        .prepare(`SELECT day ${source} AND day ${edge} ? ORDER BY day ${order} LIMIT 1`)
        .get(...params, boundary)
      return row ? Number(row.day.slice(0, 4)) : null
    }
    const navigation = year
      ? { previousYear: adjacentYear('<', 'DESC', start), nextYear: adjacentYear('>', 'ASC', end) }
      : {}
    const dimensions = full
      ? 'session,kind,provider,'
      : overheadView
        ? 'kind,'
        : view === 'providers'
          ? 'provider,'
          : view === 'workspaces'
            ? 'workspace,'
            : ''
    const details = full ? 'workspace,title,parent,' : ''
    const union = !!year && !calendar && (from < start || to > end)
    const lo = year ? start : from,
      hi = year ? end : to
    const bounds = union ? [from, to, lo, hi] : [lo, hi]
    const rows = this.db
      .prepare(
        `SELECT day,peak,model,${this.tariffColumn} AS tariffId,${dimensions}${details}
      ${byHour ? `CASE WHEN day BETWEEN ? AND ? THEN ${hourSQL} ELSE -1 END` : '-1'} AS slot,
      COUNT(*) requests,SUM(input) input,SUM(output) output,SUM(cacheRead) cacheRead,SUM(cacheWrite) cacheWrite,
      SUM(CASE WHEN latency>firstToken THEN output ELSE 0 END) generated,
      SUM(CASE WHEN latency>firstToken THEN latency-firstToken ELSE 0 END) ms
 ${ranged} AND (${union ? 'day BETWEEN ? AND ? OR ' : ''}day BETWEEN ? AND ?)
 GROUP BY day,peak,model,tariffId,${dimensions}slot`,
      )
      .iterate(...(byHour ? [from, to] : []), ...queryParams, ...bounds)
    const hours = new Map()
    const days = new Map(),
      models = new Map(),
      spaces = new Map(),
      sessions = new Map(),
      kinds = new Map(),
      missing = new Set()
    const providers = new Map(),
      overhead = new Map(),
      overheadTotal = sum()
    const total = sum()
    for (const r of rows) {
      const rate = this.rate(r)
      const multiplier = this.multiplier(r, rate)
      const amount = amountOf(r, rate, multiplier)
      if (wantsDays) {
        if (!days.has(r.day)) days.set(r.day, trendSum(r.day))
        addTrend(days.get(r.day), r, amount, rate, multiplier)
      }
      if (calendar) continue
      if (r.day < from || r.day > to) continue
      if (byHour) {
        const key = r.day + ':' + r.slot
        if (!hours.has(key)) hours.set(key, { ...trendSum(r.day), hour: r.slot })
        addTrend(hours.get(key), r, amount, rate, multiplier)
        if (trendOnly || (hour != null && r.slot !== Number(hour))) continue
      }
      if (!rate) missing.add(r.model)
      add(total, r, amount)
      if (detailed || view === 'models') group(models, r.model, r.model, r, amount)
      if (detailed || view === 'providers') group(providers, r.provider, r.provider, r, amount)
      if (full || view === 'workspaces') {
        const name = workspaceTitle(r.workspace, names)
        if (detailed || view === 'workspaces') group(spaces, r.workspace, name, r, amount)
        if (full) {
          group(sessions, r.session, r.title || r.session, r, amount, name)
          sessions.get(r.session).parent = r.parent
        }
      }
      if (!overheadView) continue
      const kind = r.kind === 'attempt' || r.kind === 'interrupted' ? 'request' : r.kind
      const auxiliary = kind !== 'request' && kind !== 'compaction'
      const category = auxiliary && kind !== 'title' ? 'aux' : kind
      group(kinds, category, category, r, amount)
      if (auxiliary) {
        add(overheadTotal, r, amount)
        group(overhead, kind, kind, r, amount)
        const item = overhead.get(kind)
        item.models ??= new Map()
        group(item.models, r.model, r.model, r, amount)
      }
    }
    if (calendar) return { ...navigation, days: [...days.values()] }
    if (trendOnly) return { hours: [...hours.values()] }
    if (action === 'today') return { total }

    // Tool counts are day-only. Never pass a whole day off as a selected hour.
    const web =
      !overheadView || hour != null
        ? null
        : this.db
            .prepare(
              `SELECT tool,COUNT(*) calls,SUM(failed) failed FROM web_calls r
      ${filters} AND ${this.localDays ? 'CASE WHEN time IS NULL THEN day ELSE prism_day(time) END' : 'day'} BETWEEN ? AND ? GROUP BY tool`,
            )
            .all(...params, from, to)
    const habits =
      detailed || view === 'habits'
        ? habitsOf(
            this,
            hour == null ? ranged : `${ranged} AND ${hourSQL}=?`,
            hour == null ? queryParams : [...queryParams, Number(hour)],
            from,
            to,
            profile === '1',
          )
        : undefined
    // The habits page needs only the titles of the record holders, not every session's totals.
    if (view === 'habits' && habits.profile) {
      const title = this.db.prepare('SELECT title FROM sessions WHERE id=?')
      for (const record of Object.values(habits.profile.records)) {
        const id = record?.session
        if (id && !sessions.has(id)) sessions.set(id, { key: id, label: title.get(id)?.title || id })
      }
    }
    const choices =
      routes === '1'
        ? { routes: (this.routes ??= this.db.prepare('SELECT DISTINCT model,provider FROM requests').all()) }
        : {}
    return {
      from,
      to,
      total,
      ...navigation,
      ...choices,
      days: [...days.values()],
      models: sorted(models),
      workspaces: sorted(spaces),
      ...(byHour ? { hours: [...hours.values()] } : {}),
      providers: sorted(providers),
      habits,
      web,
      overheadTotal,
      overhead: sorted(overhead).map((r) => ({ ...r, models: sorted(r.models) })),
      sessions: view === 'habits' ? [...sessions.values()] : sorted(sessions),
      kinds: sorted(kinds),
      missing: [...missing],
    }
  }
}
