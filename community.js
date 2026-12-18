import { readFileSync, writeFileSync, renameSync, rmSync, statSync } from 'node:fs'
import { randomUUID } from 'node:crypto'
import { join } from 'node:path'
export const feedURL =
  'https://raw.githubusercontent.com/LaoYueHanNi/model-price-table/master/model_pricing.json'
const limit = 4 * 1024 * 1024
function check(valid) {
  if (!valid) throw Error('invalid-community-prices')
}
const number = (n) => Number.isSafeInteger(n) && n >= 0
function id(name) {
  check(typeof name === 'string' && name.length <= 200 && name.trim() && !/[\x00-\x1f]/.test(name))
  return name.trim().toLowerCase()
}
function list(values = []) {
  check(Array.isArray(values))
  return values
}

// Expand only finite literal alternatives. Never execute regular expressions from the network.
function expand(pattern) {
  check(
    typeof pattern === 'string' && pattern.length <= 240 && pattern.startsWith('^') && pattern.endsWith('$'),
  )
  let pos = 1
  function parse(depth) {
    check(depth < 10)
    let alternatives = [],
      words = ['']
    while (pos < pattern.length - 1 && pattern[pos] !== ')') {
      let ch = pattern[pos++],
        parts
      if (ch === '|') {
        alternatives.push(...words)
        words = ['']
        continue
      }
      if (ch === '(') {
        parts = parse(depth + 1)
        check(pattern[pos++] === ')')
      } else {
        if (ch === '\\') {
          ch = pattern[pos++]
          check(ch === '.' || ch === '@')
        } else check(/[A-Za-z0-9_/:\-]/.test(ch))
        parts = [ch]
      }
      if (pattern[pos] === '?') {
        pos++
        parts.push('')
      }
      check(words.length * parts.length + alternatives.length <= 128)
      words = words.flatMap((a) => parts.map((b) => a + b))
    }
    return alternatives.concat(words)
  }
  const result = parse(0)
  check(pos === pattern.length - 1)
  return result
}
function costs(row) {
  const [input, output, cacheRead, cacheWrite] = [
    row.inputCostPerMillion,
    row.outputCostPerMillion,
    row.cacheReadCostPerMillion,
    row.cacheCreationCostPerMillion,
  ]
  for (const n of [input, output, cacheRead, cacheWrite]) check(Number.isFinite(n) && n >= 0 && n <= 1e6)
  return { input, output, cacheRead, cacheWrite }
}
function dates(items) {
  return new Set(
    list(items).map((d) => {
      check(typeof d === 'string' && new Date(d).toISOString().slice(0, 10) === d)
      return d
    }),
  )
}
export function compileFeed(feed) {
  check(
    feed.currency === 'RMB' &&
      number(feed.version) &&
      number(feed.updatedAt) &&
      list(feed.models).length > 0 &&
      feed.models.length <= 5000,
  )
  const calendars = new Map(
    Object.entries(feed.calendars ?? {}).map(([key, c]) => [
      key,
      { off: dates(c.offDays), work: dates(c.workDays) },
    ]),
  )
  const models = new Map(),
    prices = [null],
    aliases = new Map(),
    patterns = new Map()
  function node(row) {
    const slots = list(row.dailySlots).map((s) => {
      const calendar = calendars.get(s.calendar)
      check(s.calendar === undefined || calendar)
      const days = s.daysOfWeek ?? [1, 2, 3, 4, 5, 6, 7]
      check(Array.isArray(days) && days.length && days.every((d) => number(d) && d >= 1 && d <= 7))
      const windows = list(s.windows)
      check(
        windows.length &&
          windows.every(
            (w) =>
              number(w.startMinute) &&
              number(w.endMinute) &&
              w.startMinute < w.endMinute &&
              w.endMinute <= 1440,
          ),
      )
      return { days, calendar, windows, key: prices.push({ ...costs(s), eligible: true, high: true }) - 1 }
    })
    return { slots, key: prices.push({ ...costs(row), eligible: slots.length > 0, high: false }) - 1 }
  }
  function period(row) {
    const tiers = list(row.contextTiers)
      .map((t) => {
        check(number(t.threshold))
        return { ...node(t), threshold: t.threshold }
      })
      .sort((a, b) => b.threshold - a.threshold)
    check(tiers.every((t, i) => !i || t.threshold !== tiers[i - 1].threshold))
    return { ...node(row), tiers }
  }
  function alias(map, name, key) {
    const k = id(name)
    check(map.size < 30000)
    map.set(k, map.has(k) && map.get(k) !== key ? null : key)
  }
  for (const m of feed.models) {
    const key = id(m.modelId)
    check(!models.has(key))
    for (const a of list(m.aliases)) alias(aliases, a, key)
    for (const p of list(m.aliasPatterns)) for (const a of expand(p)) alias(patterns, a, key)
    const history = list(m.timeRules)
      .map((r) => {
        check(number(r.startTime) && number(r.endTime) && r.startTime <= r.endTime)
        return { ...period(r), start: r.startTime, end: r.endTime }
      })
      .sort((a, b) => a.start - b.start)
    check(history.every((r, i) => !i || history[i - 1].end < r.start))
    models.set(key, { ...period(m), history })
  }
  for (const [name, key] of patterns) if (!aliases.has(name)) aliases.set(name, key)
  return { models, prices, aliases, version: feed.version, updatedAt: feed.updatedAt }
}
export function tariff(model, time, size, billing) {
  const sec = Math.floor(time / 1000)
  const period = model.history.find((r) => r.start <= sec && sec <= r.end) ?? model
  const node = period.tiers.find((t) => t.threshold <= size) ?? period
  if (!node.slots.length) return node.key
  const { day, weekday, minute } = billing(time)
  for (const { calendar, days, windows, key } of node.slots) {
    if (calendar?.off.has(day) || (!calendar?.work.has(day) && !days.includes(weekday))) continue
    if (windows.some((w) => w.startMinute <= minute && minute < w.endMinute)) return key
  }
  return node.key
}
export function effective(manual, feed, rules = {}) {
  const rates = new Map(manual)
  for (const [key, m] of feed?.models ?? []) if (!rates.has(key)) rates.set(key, m)
  // Explicit mappings are one-hop only. Do not allow chains or remote aliases to override a manual price.
  const direct = new Map(rates)
  for (const [name, key] of Object.entries(rules.aliases ?? {}))
    if (!manual.has(name) && direct.has(key)) rates.set(name, direct.get(key))
  if (rules.communityAliases !== false)
    for (const [name, key] of feed?.aliases ?? [])
      if (key && !rates.has(name)) rates.set(name, rates.get(key))
  return rates
}
export function displayRate(rate, feed) {
  if (!rate.key) return rate
  const { eligible, high, ...base } = feed.prices[rate.key]
  const slot = feed.prices[rate.slots[0]?.key]
  const peak = slot && base.input ? slot.input / base.input : 1
  return {
    ...base,
    peak: peak >= 1 ? peak : 1,
    community: true,
    variable: !!(rate.tiers.length || rate.history.length || slot),
  }
}
async function download(signal) {
  const response = await fetch(feedURL, { signal, redirect: 'error', credentials: 'omit' })
  if (!response.ok || !response.body || Number(response.headers.get('content-length')) > limit) {
    await response.body?.cancel()
    throw Error('feed-http')
  }
  const pieces = []
  let size = 0
  for await (const chunk of response.body) {
    size += chunk.length
    check(size <= limit)
    pieces.push(chunk)
  }
  return Buffer.concat(pieces)
}
function decode(bytes) {
  check(bytes.length <= limit)
  return compileFeed(JSON.parse(new TextDecoder('utf8', { fatal: true }).decode(bytes)))
}
export class Community {
  constructor(dir) {
    this.path = join(dir, 'community.json')
    this.error = false
    try {
      const s = statSync(this.path)
      check(s.size <= limit)
      this.feed = decode(readFileSync(this.path))
      this.synced = s.mtimeMs
    } catch (e) {
      if (e.code !== 'ENOENT') this.error = true
    }
  }
  get status() {
    return {
      busy: !!this.pending,
      failed: this.error,
      count: this.feed?.models.size ?? 0,
      version: this.feed?.version,
      synced: this.synced,
    }
  }
  sync(onChange, load = download) {
    if (this.pending) return this.pending
    this.controller = new AbortController()
    const signal = AbortSignal.any([this.controller.signal, AbortSignal.timeout(15000)])
    this.pending = Promise.resolve()
      .then(() => load(signal))
      .then((bytes) => {
        signal.throwIfAborted()
        const next = decode(bytes)
        check(!this.feed || next.version >= this.feed.version)
        const tmp = this.path + '.' + randomUUID() + '.tmp'
        writeFileSync(tmp, bytes, { flag: 'wx', mode: 0o600 })
        try {
          renameSync(tmp, this.path)
        } catch (e) {
          rmSync(tmp, { force: true })
          throw e
        }
        this.feed = next
        this.synced = Date.now()
        this.error = false
        onChange()
      })
      .catch(() => {
        this.error = true
      })
      .finally(() => {
        this.pending = null
      })
      .then(() => this.status)
    return this.pending
  }
}
