// Pure trend calculations shared with the trend view and its tests.
// Time keys here are civil reporting dates supplied by the ledger. UTC arithmetic avoids browser DST.
export const DAY = 86400000,
  parts = ['input', 'output', 'cacheRead', 'cacheWrite']
export const barOptions = ['tokens', 'cost', 'requests', 'off'],
  lineOptions = ['cost', 'tokens', 'requests', 'hit', 'speed', 'off']
export const grains = ['auto', 'hour', 'day', 'week', 'month']
export const preferenceKey = 'dsh-usage-prism:trend:v1'
const iso = (ms) => new Date(ms).toISOString().slice(0, 10)
const clock = (n) => String(n).padStart(2, '0') + ':00'
const FIELDS = ['requests', 'tokens', 'cost', 'ms', 'generated', 'unpriced', ...parts]
// Manual hourly ranges longer than this use sparse buckets instead of a dense hour grid.
export const SPARSE_HOURS = 2160

export function trendSettings(raw) {
  const bars = barOptions.includes(raw?.bars) ? raw.bars : 'tokens'
  const line =
    lineOptions.includes(raw?.line) && raw.line !== bars ? raw.line : bars === 'cost' ? 'tokens' : 'cost'
  const grain = grains.includes(raw?.grain) ? raw.grain : 'auto'
  const hidden = parts.filter((k) => Array.isArray(raw?.hidden) && raw.hidden.includes(k))
  return {
    bars,
    line,
    grain,
    cumulative: raw?.cumulative === true,
    hidden: hidden.length === parts.length ? [] : hidden,
  }
}
export function readTrend() {
  try {
    return trendSettings(JSON.parse(localStorage.getItem(preferenceKey)))
  } catch {
    return trendSettings()
  }
}
export function updateTrend(current, key, value) {
  const next = { ...current, [key]: value }
  // Swap colliding metrics; ratios and speed can only live on the line.
  if (next.line === next.bars) {
    if (key === 'bars') next.line = current.bars
    else next.bars = barOptions.includes(current.line) ? current.line : value === 'off' ? 'tokens' : 'off'
  }
  return trendSettings(next)
}
// Entries of a bucket collection: dense buckets are a plain array; sparse windows know their
// stored slots so scans (availability, series) never touch the empty hours.
function entries(buckets) {
  return buckets?.stored ? buckets.stored() : buckets
}
export function trendHasData(buckets) {
  return entries(buckets).some((b) => b.requests)
}
export function trendParts(buckets, selected) {
  const rows = entries(buckets)
  const available = parts.filter((k) => rows.some((b) => b[k] > 0))
  const hidden = available.filter((k) => selected.includes(k))
  return { available, hidden: hidden.length === available.length ? [] : hidden }
}
export function legendHidden(hidden, key, solo, available = parts) {
  if (solo)
    return hidden.length === available.length - 1 && !hidden.includes(key)
      ? []
      : available.filter((k) => k !== key)
  if (hidden.includes(key)) return hidden.filter((k) => k !== key)
  return hidden.length === available.length - 1 ? [] : [...hidden, key]
}
export function resolveGrain(from, to, choice) {
  if (choice !== 'auto') return choice
  const span = (Date.parse(to) - Date.parse(from)) / DAY + 1
  return span === 1 ? 'hour' : span <= 31 ? 'day' : span <= 112 ? 'week' : 'month'
}

function blank() {
  const b = { requests: 0, tokens: 0, cost: 0, ms: 0, generated: 0, unpriced: 0 }
  for (const k of parts) b[k] = 0
  b.costs = {}
  for (const k of parts) b.costs[k] = 0
  return b
}
function addRow(b, r) {
  for (const k of FIELDS) b[k] += r[k] ?? 0
  for (const k of parts) b.costs[k] += r.costs?.[k] ?? 0
}
function titleOf(b) {
  return b.from + ' · ' + clock(b.hour) + '–' + clock(b.hour + 1)
}
function labelOf(b, grain) {
  return grain === 'hour'
    ? clock(b.hour)
    : grain === 'month'
      ? b.from.slice(0, 7)
      : b.from.slice(5).replace('-', '/')
}
function settle(b, hourly, grain) {
  const input = b.input + b.cacheRead + b.cacheWrite
  b.hit = input ? (100 * b.cacheRead) / input : null
  b.speed = b.ms ? (1000 * b.generated) / b.ms : null
  b.title = hourly ? titleOf(b) : b.from === b.to ? b.from : b.from + ' – ' + b.to
  b.label = labelOf(b, hourly ? 'hour' : grain)
  return b
}
// Sparse bucket: hit/speed/title/label are generated on first read (hover, ticks, tooltip, drill-down).
function lazy(key, compute) {
  return {
    enumerable: true,
    configurable: true,
    get() {
      const value = compute(this)
      Object.defineProperty(this, key, { value, enumerable: true, writable: true, configurable: true })
      return value
    },
  }
}
const derived = {
  hit: lazy('hit', (b) => {
    const input = b.input + b.cacheRead + b.cacheWrite
    return input ? (100 * b.cacheRead) / input : null
  }),
  speed: lazy('speed', (b) => (b.ms ? (1000 * b.generated) / b.ms : null)),
  title: lazy('title', titleOf),
  label: lazy('label', (b) => labelOf(b, 'hour')),
}
function settleLazy(b) {
  return Object.defineProperties(b, derived)
}

// Dense-compatible view over a sparse hour map: length is the full hour count, numeric reads
// return the stored bucket or a lazily created (cached) empty hour. Only numeric access is
// intercepted; scans use the stored slot list instead of poking every index.
function slotView(sparse) {
  const { slots, empties, first, total } = sparse
  const present = (slot) => {
    const b = slots.get(slot)
    if (b) return b
    let e = empties.get(slot)
    if (!e) {
      const date = iso(first + Math.floor(slot / 24) * DAY)
      e = settleLazy(Object.assign(blank(), { from: date, to: date, hour: slot % 24 }))
      if (empties.size >= 256) empties.delete(empties.keys().next().value)
      empties.set(slot, e)
    }
    return e
  }
  return new Proxy(new Array(total), {
    get(target, prop, recv) {
      if (typeof prop === 'string' && /^\d+$/.test(prop)) {
        const i = Number(prop)
        return i >= 0 && i < total ? present(i) : undefined
      }
      return Reflect.get(target, prop, recv)
    },
  })
}

export function trendWindow(rows, from, to, grain) {
  const first = Date.parse(from),
    end = Date.parse(to),
    hourly = grain === 'hour'
  const days = Math.max(0, Math.floor((end - first) / DAY) + 1)
  if (hourly && days * 24 > SPARSE_HOURS) return sparseHours(rows, from, to, first, days * 24)
  const buckets = [],
    byDate = new Map()
  if (hourly) {
    for (let ms = first; ms <= end; ms += DAY) {
      const date = iso(ms)
      byDate.set(date, buckets.length)
      for (let hour = 0; hour < 24; hour++) buckets.push({ from: date, to: date, hour })
    }
  } else {
    for (let ms = first; ms <= end;) {
      const d = new Date(ms)
      let last = ms
      if (grain === 'week') last += ((7 - d.getUTCDay()) % 7) * DAY
      if (grain === 'month') last = Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)
      buckets.push({ from: iso(ms), to: iso(Math.min(last, end)) })
      ms = last + DAY
    }
  }
  for (const b of buckets) {
    Object.assign(b, blank())
    if (!hourly) for (let d = Date.parse(b.from); d <= Date.parse(b.to); d += DAY) byDate.set(iso(d), b)
  }
  for (const r of rows) {
    const index = byDate.get(r.date)
    const b = hourly ? buckets[index + r.hour] : index
    if (!b) continue
    addRow(b, r)
  }
  for (const b of buckets) settle(b, hourly, grain)
  return { buckets }
}

// Long manual hourly ranges: no hour grid and no per-hour objects. Real rows are merged into one
// bucket per hour slot in a sparse Map; every other slot is an empty hour created (and cached)
// on demand. The buckets view still reports the full hour count as its length.
function sparseHours(rows, from, to, first, total) {
  const slots = new Map()
  for (const r of rows) {
    const hour = Number(r.hour)
    const slot = Math.floor((Date.parse(r.date) - first) / DAY) * 24 + hour
    if (!Number.isInteger(hour) || hour < 0 || hour > 23 || !(slot >= 0 && slot < total)) continue
    let b = slots.get(slot)
    if (!b) {
      b = blank()
      slots.set(slot, b)
    }
    addRow(b, r)
  }
  for (const [slot, b] of slots) {
    const date = iso(first + Math.floor(slot / 24) * DAY)
    settleLazy(Object.assign(b, { from: date, to: date, hour: slot % 24 }))
  }
  const view = {
    slots,
    empties: new Map(),
    first,
    total,
    storedSlots: [...slots.keys()].sort((x, y) => x - y),
  }
  const buckets = slotView(view)
  const stored = view.storedSlots.map((slot) => slots.get(slot))
  Object.defineProperties(buckets, {
    sparse: { value: true, enumerable: false },
    count: { value: total, enumerable: false },
    stored: { value: () => stored, enumerable: false },
    slots: { value: view.storedSlots, enumerable: false },
    empty: { value: (slot) => buckets[slot], enumerable: false },
  })
  return { buckets, sparse: true, count: total, first }
}
// Number of slots in a window (sparse windows keep the full hour count without building it).
export function trendCount(window) {
  return window?.sparse ? window.count : (window?.buckets?.length ?? window?.length ?? 0)
}
// Bucket at a slot index: dense arrays are O(1); sparse windows read the slot view on demand.
export function trendBucket(buckets, index) {
  if (!(index >= 0 && index < buckets.length)) return undefined
  return buckets[index]
}

// The display may hide bars, but resizing must never change the saved selection.
export function trendAxes({ bars, line, cumulative }, count, width) {
  const pad = width < 520 ? 48 : 67
  const dense = bars !== 'off' && width - pad - (line === 'off' ? 8 : pad) < count * 5
  if (dense || (cumulative && line === 'off'))
    return { bars: 'off', line: line === 'off' ? bars : line, dense }
  return { bars, line, dense }
}

function scale(key, max) {
  if (key === 'hit') return 100
  if (!max) return key === 'cost' ? 1 : 4
  const raw = max / 4,
    base = 10 ** Math.floor(Math.log10(raw))
  const step = base * ([1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].find((n) => n * base >= raw) ?? 10)
  return 4 * (key === 'requests' ? Math.ceil(step) : step)
}

// One point of the line/bar series for bucket b with the running totals so far.
// Stack order is each bar's own visible values descending, bottom-first; ties keep parts order.
export function stackOrder(bucket, bars, hidden = []) {
  const values = bars === 'cost' ? bucket.costs : bucket
  const visible = bars === 'requests' ? ['requests'] : parts.filter((k) => !hidden.includes(k))
  return visible
    .map((k, i) => ({ k, i, v: Number(values?.[k]) || 0 }))
    .sort((a, b) => b.v - a.v || a.i - b.i)
    .map(({ k }) => k)
}
function point(b, keys, { bars, line, cumulative, hidden }, state) {
  const values = bars === 'cost' ? b.costs : b
  const stack = keys.map((k) => values[k])
  let dot = line === 'off' ? null : b[line]
  if (cumulative && line !== 'off') {
    if (line === 'hit') {
      state.sum += 100 * b.cacheRead
      state.base += b.input + b.cacheRead + b.cacheWrite
    } else if (line === 'speed') {
      state.sum += 1000 * b.generated
      state.base += b.ms
    } else {
      state.sum += dot
      state.base = 1
    }
    dot = state.base ? state.sum / state.base : null
  }
  if (line === 'cost') {
    state.requests = (cumulative ? state.requests : 0) + b.requests
    state.unpriced = (cumulative ? state.unpriced : 0) + b.unpriced
    if (state.unpriced && state.unpriced === state.requests) dot = null
  }
  let height = 0
  for (const n of stack) height += n
  const point = { stack, height, dot, ...(state.unpriced ? { partial: true } : {}) }
  if (keys.length > 1 && height > 0) point.order = stackOrder(b, bars, hidden)
  return point
}

// Series for a sparse hourly window. Stored hours are computed once; points is a plain array of
// the full hour grid (length = hour count) where every empty hour after the same stored hour
// shares one zero point that carries the dense-path cumulative value (and partial flag).
function sparseSeries(window, config) {
  const { bars, line, cumulative, hidden } = config
  const keys =
    bars === 'off' ? [] : bars === 'requests' ? ['requests'] : parts.filter((k) => !hidden.includes(k))
  const state = { sum: 0, base: 0, requests: 0, unpriced: 0 }
  const stored = window.stored(),
    slots = window.slots
  const points = new Array(window.count)
  let maxHeight = 0,
    maxDot = 0
  let prev = 0
  for (let k = 0; k < slots.length; k++) {
    const slot = slots[k]
    if (slot > prev) fillGap(points, prev, slot, state, keys, line, cumulative)
    const p = point(stored[k], keys, config, state)
    if (p.height > maxHeight) maxHeight = p.height
    if ((p.dot ?? 0) > maxDot) maxDot = p.dot ?? 0
    points[slot] = p
    prev = slot + 1
  }
  if (prev < window.count) fillGap(points, prev, window.count, state, keys, line, cumulative)
  return { keys, points, left: scale(bars, maxHeight), right: scale(line, maxDot), sparse: true }
}
// Fill an empty stretch [from,to) with shared zero points matching the dense algorithm:
// cumulative lines keep the running value (hit/speed ratio, summed total, or cost with its
// partial flag); non-cumulative lines show 0 (or null for hit/speed). One object per stretch.
function fillGap(points, from, to, state, keys, line, cumulative) {
  let dot = null,
    partial = false
  if (line === 'off') dot = null
  else if (!cumulative) dot = line === 'hit' || line === 'speed' ? null : 0
  else if (line === 'hit' || line === 'speed') dot = state.base ? state.sum / state.base : null
  else if (line === 'cost') dot = state.unpriced && state.unpriced === state.requests ? null : state.sum
  else dot = state.sum
  if (cumulative && line === 'cost' && state.unpriced) partial = true
  const gap = { stack: keys.map(() => 0), height: 0, dot, ...(partial ? { partial: true } : {}) }
  points.fill(gap, from, to)
}
export function trendSeries(buckets, config) {
  if (buckets?.sparse) return sparseSeries(buckets, config)
  const { bars, line, hidden } = config
  const keys =
    bars === 'off' ? [] : bars === 'requests' ? ['requests'] : parts.filter((k) => !hidden.includes(k))
  const state = { sum: 0, base: 0, requests: 0, unpriced: 0 }
  const points = buckets.map((b) => point(b, keys, config, state))
  let maxHeight = 0,
    maxDot = 0
  for (const p of points) {
    maxHeight = Math.max(maxHeight, p.height)
    maxDot = Math.max(maxDot, p.dot ?? 0)
  }
  return { keys, points, left: scale(bars, maxHeight), right: scale(line, maxDot) }
}
// Point k of any series: a dense array or a sparse series points view.
export function seriesPoint(points, k) {
  return points[k]
}
// Collapse subpixel runs only for drawing. Preserve extrema and gaps; interaction uses every bucket.
// points is either a dense point array or a sparse points view with the same index semantics.
export function linePath(points, x0, step, top, bottom, right) {
  let path = ''
  const length = points.length
  const at = (i) => points[i]
  const x = (i) => x0 + (i + 0.5) * step
  const y = (i) => bottom - ((bottom - top) * at(i).dot) / right
  const xy = (a, b) => a.toFixed(2) + ' ' + b.toFixed(2)
  const run = []
  // Monotone cubic Hermite: flatten extrema and bound each tangent by both adjacent slopes.
  const slope = (a, b) => (y(b) - y(a)) / (b - a)
  const tangent = (a, b) => (a * b <= 0 ? 0 : (2 * a * b) / (a + b))
  function flush() {
    if (!run.length) return
    path += ' M' + xy(x(run[0]), y(run[0]))
    if (run.length === 1) path += 'h0.01'
    let m = run.length > 1 ? slope(run[0], run[1]) : 0
    for (let k = 1; k < run.length; k++) {
      const a = run[k - 1],
        b = run[k],
        d = slope(a, b)
      const next = k + 1 < run.length ? tangent(d, slope(b, run[k + 1])) : d
      const span = (b - a) / 3
      if (d === 0 || run.length === 2) path += ' L' + xy(x(b), y(b))
      else
        path +=
          ' C' +
          xy(x(a) + span * step, y(a) + span * m) +
          ' ' +
          xy(x(b) - span * step, y(b) - span * next) +
          ' ' +
          xy(x(b), y(b))
      m = next
    }
    run.length = 0
  }
  for (let i = 0; i < length;) {
    if (at(i).dot == null) {
      flush()
      i++
      continue
    }
    let end = i,
      low = i,
      high = i
    while (end + 1 < length && at(end + 1).dot != null && Math.floor(x(end + 1)) === Math.floor(x(i))) {
      end++
      if (at(end).dot < at(low).dot) low = end
      if (at(end).dot > at(high).dot) high = end
    }
    run.push(i)
    for (const j of [Math.min(low, high), Math.max(low, high)]) if (j > i && j < end) run.push(j)
    if (end > i) run.push(end)
    i = end + 1
  }
  flush()
  return path
}

export function trendIndex(fraction, count) {
  return Math.max(0, Math.min(count - 1, Math.floor(fraction * count)))
}

// Anchor the overlay beside the selected bucket, never in document flow.
export function trendTipPosition(x, width) {
  const size = Math.min(284, width),
    gap = 16
  const left = x <= width / 2 ? x + gap : x - gap - size
  return { left: Math.max(0, Math.min(left, width - size)), width: size }
}
