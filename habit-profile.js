// Only the habits tab asks for this breakdown. Input: one aggregate per session, model and ten-minute slot.
const dayMs = 86400000
const dateAt = (ms) => new Date(ms).toISOString().slice(0, 10)
const totals = () => ({ requests: 0, tokens: 0, output: 0, cost: 0, unpriced: 0 })
function entry(map, key, props = {}) {
  if (!map.has(key)) map.set(key, { ...props, ...totals() })
  return map.get(key)
}
function top(items, key) {
  let best = null
  for (const item of items) {
    if (key === 'cost' && item.unpriced === item.requests) continue
    if (!best || item[key] > best[key]) best = item
  }
  return best
}

export function habitProfile(rows, from, to, price) {
  const first = Date.parse(from),
    days = 1 + (Date.parse(to) - first) / dayMs
  const counts = Array(7).fill(0),
    grid = Array.from({ length: 168 }, totals)
  const daily = new Map(),
    hourly = new Map(),
    sessions = new Map()
  const groups = [totals(), totals()],
    favorites = [new Map(), new Map()]
  const models = new Map(),
    span = days <= 42 ? 1 : days <= 294 ? 7 : Math.ceil(days / 42)
  const bins = Array.from({ length: Math.ceil(days / span) }, (_, i) => ({
    from: dateAt(first + i * span * dayMs),
    to: dateAt(first + (Math.min(days, (i + 1) * span) - 1) * dayMs),
    values: new Map(),
  }))
  const firstWeekday = (new Date(first).getUTCDay() + 6) % 7
  for (let i = 0; i < days; i++) counts[(firstWeekday + i) % 7]++
  let night = 0,
    weekend = 0,
    peak = null,
    lastKey = -1,
    previousSession,
    concurrent = 0
  for (const r of rows) {
    const offset = (Date.parse(r.day) - first) / dayMs,
      weekday = (firstWeekday + offset) % 7
    const side = r.children ? 1 : 0,
      slot = r.hour * 6 + r.block,
      key = offset * 144 + slot
    const amount = price(r),
      tokens = r.input + r.output + r.cacheRead + r.cacheWrite
    // SQL orders by day/hour/block/session/model, so duplicates are adjacent.
    if (key !== lastKey) {
      lastKey = key
      previousSession = null
      concurrent = 0
    }
    if (previousSession !== r.session) {
      previousSession = r.session
      concurrent++
    }
    if (!peak || concurrent > peak.count)
      peak = { day: r.day, hour: r.hour, minute: 10 * r.block, count: concurrent }
    if (r.hour < 6) night += r.n
    if (weekday >= 5) weekend += r.n
    favorites[side].set(r.model, (favorites[side].get(r.model) || 0) + r.n)
    const targets = [
      grid[weekday * 24 + r.hour],
      groups[side],
      entry(daily, r.day, { day: r.day }),
      entry(hourly, offset * 24 + r.hour, { day: r.day, hour: r.hour }),
      entry(sessions, r.session, { session: r.session }),
      entry(models, r.model, { model: r.model }),
      entry(bins[Math.floor(offset / span)].values, r.model, { model: r.model }),
    ]
    for (const item of targets) {
      item.requests += r.n
      item.tokens += tokens
      item.output += r.output
      item.cost += amount ?? 0
      if (amount == null) item.unpriced += r.n
    }
  }
  groups.forEach((g, i) => {
    g.favorite = [...favorites[i]].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null
  })
  const values = [],
    sum = groups[0].requests + groups[1].requests
  let streak = 0,
    longest = null
  for (let i = 0; i < days; i++) {
    const day = dateAt(first + i * dayMs),
      n = daily.get(day)?.requests ?? 0
    values.push(n)
    streak = n ? streak + 1 : 0
    if (streak > (longest?.days ?? 0))
      longest = { days: streak, day: dateAt(first + (i + 1 - streak) * dayMs), end: day }
  }
  values.sort((a, b) => a - b)
  const median = (values[Math.floor((days - 1) / 2)] + values[Math.floor(days / 2)]) / 2
  const weekendDays = counts[5] + counts[6]
  const rhythm = {
    active: daily.size,
    days,
    mean: sum / days,
    median,
    night,
    models: models.size,
    weekday: days > weekendDays ? (sum - weekend) / (days - weekendDays) : null,
    weekend: weekendDays ? weekend / weekendDays : null,
  }

  const records = {
    busyDay: top(daily.values(), 'requests'),
    costDay: top(daily.values(), 'cost'),
    busyHour: top(hourly.values(), 'requests'),
    longest,
    peakSessions: peak,
    tokenSession: top(sessions.values(), 'tokens'),
    costSession: top(sessions.values(), 'cost'),
  }
  return {
    grid,
    counts,
    groups,
    rhythm,
    records,
    models: [...models.values()],
    bins: bins.map(({ from, to, values }) => ({ from, to, values: [...values.values()] })),
  }
}
