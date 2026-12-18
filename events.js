/**
 * Pure extraction of billed model requests from a DSH session event log.
 *
 * Input is the complete `handle.read()` event array plus the session header.
 * This module never reads files, mutates its inputs, or returns conversation text.
 */

const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value)
const count = (value) =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 ? value : null
const str = (value) => (typeof value === 'string' ? value : '')
const hasRoute = (route) => route.provider !== '' || route.model !== ''
const isInheritedMarker = (event) =>
  event.type === 'session/end-seed' && isObject(event.data) && event.data.inherited === true

/** Latest usage chunk in a compact assistant stream; DSH's assembler keeps the last one. */
function streamUsage(stream) {
  if (!Array.isArray(stream)) return undefined
  for (let i = stream.length - 1; i >= 0; i--) {
    const record = stream[i]
    if (
      isObject(record) &&
      record.type === 'chunk' &&
      isObject(record.chunk) &&
      record.chunk.type === 'usage'
    ) {
      return record.chunk.usage
    }
  }
  return undefined
}

/** Time of the first output token chunk, in DSH's `isTokenDelta` sense. */
function firstTokenTime(stream) {
  if (!Array.isArray(stream)) return null
  for (const record of stream) {
    if (!isObject(record)) continue
    if (record.type === 'chunk') {
      const chunk = record.chunk
      if (!isObject(chunk) || !Number.isSafeInteger(record.time)) continue
      if (
        (chunk.type === 'text-delta' || chunk.type === 'reasoning-delta') &&
        typeof chunk.text === 'string' &&
        chunk.text !== ''
      )
        return record.time
      if (
        chunk.type === 'tool-call-delta' &&
        ((typeof chunk.argumentsDelta === 'string' && chunk.argumentsDelta !== '') ||
          chunk.name !== undefined)
      ) {
        return record.time
      }
      continue
    }
    if (!Number.isSafeInteger(record.time0)) continue
    const fragments = record.type === 'tool-call-chunks' ? record.args : record.texts
    if (!Array.isArray(fragments)) continue
    const dt = Array.isArray(record.dt) ? record.dt : []
    // A name-bearing tool-call run starts with its first member; other runs with the first non-empty fragment.
    if (record.type === 'tool-call-chunks' && record.name !== undefined) return record.time0
    let time = record.time0
    for (let i = 0; i < fragments.length; i++) {
      if (i > 0) {
        if (!Number.isSafeInteger(dt[i - 1])) break
        time += dt[i - 1]
      }
      if (typeof fragments[i] === 'string' && fragments[i] !== '') return time
    }
  }
  return null
}

/** Normalize a TokenUsage into non-negative integer buckets, or null when unusable. */
export function normalizeUsage(usage) {
  if (!isObject(usage)) return null
  const input = count(usage.inputTokens)
  const output = count(usage.outputTokens)
  if (input === null || output === null) return null
  const cacheRead = usage.cacheReadTokens === undefined ? 0 : count(usage.cacheReadTokens)
  const cacheWrite = usage.cacheWriteTokens === undefined ? 0 : count(usage.cacheWriteTokens)
  if (cacheRead === null || cacheWrite === null) return null
  if (usage.totalTokens !== undefined) {
    const total = count(usage.totalTokens)
    if (total === null || total !== input + cacheRead + cacheWrite + output) return null
  }
  return { input, cacheRead, cacheWrite, output }
}

/** Elapsed milliseconds from `start` to `end`, or null when either timestamp is unknown. */
function elapsed(end, start) {
  if (!Number.isSafeInteger(end) || !Number.isSafeInteger(start)) return null
  const ms = end - start
  if (!Number.isSafeInteger(ms) || ms < 0) return null
  return ms
}

/** Last explicit `session/title` event title; never derived from conversation text. */
function sessionTitle(events) {
  let title = ''
  for (const event of events) {
    if (!isObject(event) || event.type !== 'session/title' || !isObject(event.data)) continue
    if (typeof event.data.title === 'string' && event.data.title.trim() !== '') title = event.data.title
  }
  return title
}

const routeOf = (source) => ({ provider: str(source?.provider), model: str(source?.model) })

function pushRow(rows, seq, time, route, kind, usage, latencyMs, firstTokenMs) {
  rows.push({
    seq,
    time,
    provider: route.provider,
    model: route.model,
    kind,
    input: usage.input,
    cacheRead: usage.cacheRead,
    cacheWrite: usage.cacheWrite,
    output: usage.output,
    latencyMs,
    firstTokenMs,
  })
}

/**
 * Extract billed requests and the explicit session title from one complete session log.
 *
 * Events in the fork-inherited prefix (`inheritedEventCount`) and before the last
 * `session/end-seed { inherited: true }` marker are not billed here; their full route
 * and streaming timing still feed later rows. Ordinary restore markers without
 * `inherited` never reset anything.
 *
 * @param {readonly object[]} events complete `handle.read()` events
 * @param {object} header session header (may carry `config.provider` / `config.model`)
 * @param {number} inheritedEventCount fork-inherited prefix length from the handle
 * @returns {{rows: object[], title: string, webCalls: object[]}}
 */
export function extract(events, header, inheritedEventCount = 0, cursor = null) {
  const { rows, title, webCalls } = extractBatch(events, header, inheritedEventCount, cursor)
  return { rows, title, webCalls }
}

export function extractBatch(events, header, inheritedEventCount = 0, cursor = null) {
  const list = Array.isArray(events) ? events : []
  const cut = Number.isSafeInteger(inheritedEventCount) && inheritedEventCount > 0 ? inheritedEventCount : 0
  let seedEnd = -1
  for (let i = list.length - 1; i >= 0; i--) {
    if (isObject(list[i]) && isInheritedMarker(list[i])) {
      seedEnd = i
      break
    }
  }
  const start = Math.max(cut, seedEnd + 1)

  // Route state folds from the beginning of the log, including inherited history. Live rows never
  // inherit the seeded session's own header route: it describes the parent, not this session.
  const headerConfig = isObject(header) && isObject(header.config) ? header.config : null
  let route = cursor?.route ?? routeOf(headerConfig)
  const liveRoute = { ...(cursor?.liveRoute ?? route) }
  const rows = []
  const webCalls = [],
    openWeb = new Map(cursor?.openWeb)
  const firstTokenByStep = new Map(cursor?.firstTokens)
  const stepStarts = new Map(cursor?.starts)

  for (let index = 0; index < list.length; index++) {
    const event = list[index]
    if (!isObject(event)) continue
    const type = event.type
    const data = isObject(event.data) ? event.data : null

    if (type === 'request/header' && data && isObject(data.header) && isObject(data.header.config)) {
      route = routeOf(data.header.config)
      // A series header begins this session's own route; a change header updates it.
      if (data.reason === 'series' || data.startsSeries === true || index >= start) {
        liveRoute.provider = route.provider
        liveRoute.model = route.model
      }
      continue
    }
    if (type === 'request/context' && data) {
      const next = routeOf(data)
      if (hasRoute(next)) {
        route = next
        if (index >= start) {
          liveRoute.provider = next.provider
          liveRoute.model = next.model
        }
      }
      continue
    }
    if (type === 'model/selection' && data) {
      const next = routeOf(data)
      if (hasRoute(next)) {
        route = next
        if (index >= start) {
          liveRoute.provider = next.provider
          liveRoute.model = next.model
        }
      }
      continue
    }
    if (type === 'step/start' && data) {
      if (Number.isSafeInteger(event.time)) stepStarts.set(`${data.turn}:${data.step}`, event.time)
      continue
    }
    if (type === 'step/end') {
      if (data) {
        const key = `${data.turn}:${data.step}`
        firstTokenByStep.delete(key)
        stepStarts.delete(key)
      }
      continue
    }
    if ((type === 'assistant/message' || type === 'assistant/attempt') && data) {
      const key = `${data.turn}:${data.step}`
      const first = firstTokenTime(data.stream)
      if (first !== null && !firstTokenByStep.has(key)) firstTokenByStep.set(key, { first, seq: event.seq })
      if (index < start) continue
      const usage = normalizeUsage(
        type === 'assistant/message' && data.usage !== undefined ? data.usage : streamUsage(data.stream),
      )
      const time = count(event.time)
      if (!usage || time === null) continue
      const message = type === 'assistant/message' && isObject(data.message) ? data.message : null
      const source = message && isObject(message.source) ? routeOf(message.source) : null
      const startedAt = stepStarts.get(key) ?? null
      // A settlement uses the first token in its own stream; a stream that lacks one falls back
      // to an earlier attempt's token only when that token belongs to this step's start window.
      const recorded = firstTokenByStep.get(key)
      const firstAt =
        first !== null
          ? first
          : recorded !== undefined && (startedAt === null || recorded.first >= startedAt)
            ? recorded.first
            : null
      const firstDelta = firstAt === null || startedAt === null || firstAt < startedAt ? null : firstAt
      const rowRoute = source && hasRoute(source) ? source : hasRoute(liveRoute) ? liveRoute : route
      pushRow(
        rows,
        event.seq,
        time,
        rowRoute,
        'request',
        usage,
        elapsed(time, startedAt),
        elapsed(firstDelta, startedAt),
      )
      if (data.interrupted === true) rows.at(-1).interrupted = true
      else if (
        type === 'assistant/attempt' ||
        data.finishReason?.kind === 'error' ||
        data.message?.finishReason?.kind === 'error'
      )
        rows.at(-1).failed = true
      continue
    }
    if (index < start) continue
    // Settled tool calls are counts, not additional model requests. Never store queries or URLs.
    if (type === 'turn/end') {
      openWeb.clear()
      stepStarts.clear()
      firstTokenByStep.clear()
    }
    if (type === 'tool/call' && ['web_search', 'web_fetch'].includes(data?.name) && data.callId) {
      openWeb.set(data.callId, { tool: data.name, model: liveRoute.model, provider: liveRoute.provider })
    } else if (type === 'tool/result') {
      const message = data?.message
      const id = message?.toolCallId || message?.source?.callId || data?.callId
      const call = openWeb.get(id)
      if (call && count(event.time) !== null) {
        webCalls.push({
          ...call,
          seq: event.seq,
          time: event.time,
          failed: !!(message?.isError || data?.error),
        })
        openWeb.delete(id)
      }
    }
    if (type === 'compaction/summary' && data) {
      const usage = normalizeUsage(data.usage)
      const time = count(event.time)
      if (!usage || time === null) continue
      // The summarization call is not wrapped by its own step/start.
      const startedAt = null
      const explicit = routeOf(data)
      pushRow(
        rows,
        event.seq,
        time,
        hasRoute(explicit) ? explicit : hasRoute(liveRoute) ? liveRoute : route,
        'compaction',
        usage,
        elapsed(time, startedAt),
        null,
      )
      continue
    }
    if (type === 'session/title-llm-request' && data && isObject(data.usage)) {
      const usage = normalizeUsage(data.usage)
      const time = count(event.time)
      if (!usage || time === null) continue
      const explicit = routeOf(isObject(data.route) ? data.route : null)
      pushRow(
        rows,
        event.seq,
        time,
        hasRoute(explicit) ? explicit : hasRoute(liveRoute) ? liveRoute : route,
        'aux',
        usage,
        null,
        null,
      )
      rows.at(-1).category = 'title'
      if (data.requestId) rows.at(-1).requestId = data.requestId
      continue
    }
    if (
      type === 'web/deepseek-search-llm-request' &&
      data &&
      isObject(data.response) &&
      isObject(data.response.usage)
    ) {
      const usage = normalizeUsage(data.response.usage)
      const time = count(event.time)
      if (!usage || time === null) continue
      const model = str(data.body?.model)
      const fallback = hasRoute(liveRoute) ? liveRoute : route
      pushRow(
        rows,
        event.seq,
        time,
        { provider: str(data.provider) || fallback.provider, model: model || fallback.model },
        'aux',
        usage,
        null,
        null,
      )
      rows.at(-1).category = 'search'
      if (data.requestId) rows.at(-1).requestId = data.requestId
    }
  }

  // Resume a partial step or web tool without storing message bodies.
  const title = sessionTitle(list) || cursor?.title || ''
  return {
    rows,
    title,
    webCalls,
    cursor: {
      route,
      liveRoute,
      title,
      starts: [...stepStarts],
      firstTokens: [...firstTokenByStep],
      openWeb: [...openWeb],
    },
  }
}
