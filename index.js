import { catalog, loadModels } from './catalog.js'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { randomUUID } from 'node:crypto'
import { Ledger } from './ledger.js'
import { ReportReader } from './reader.js'

export const inject = ['sessionPersistence', 'webServer', 'workspaceRegistry']
export const dataDir = () => join(process.env.DSH_HOME || join(homedir(), '.dsh'), 'storages', 'usage-prism')

export function observe(ledger, options, next) {
  const { purpose, model, provider, sessionId } = options
  const stream = next()
  if ((!purpose && sessionId) || purpose === 'compaction') return stream
  const time = Date.now()
  return (async function* () {
    let usage
    for await (const part of stream) {
      if (part.type === 'usage') usage = part.usage
      if (part.type === 'finish' && usage) {
        try {
          ledger.auxiliary({
            sessionId,
            model,
            provider,
            usage,
            time,
            auxKind: purpose,
            requestId: (typeof options.requestId === 'string' && options.requestId) || randomUUID(),
          })
        } catch {
          ledger.status.telemetryErrors = (ledger.status.telemetryErrors || 0) + 1
        } // Telemetry must never interrupt generation.
        usage = null
      }
      yield part
    }
  })()
}

export function operations(ledger, source, registry, reader, getLLM = () => null) {
  async function visiblePrices() {
    const query = { view: 'catalog' }
    const [history, live] = await Promise.all([
      reader ? reader.read(query, new Map()) : ledger.report(query),
      loadModels(getLLM()),
    ])
    return catalog(ledger.pricing, history.history, live, ledger.rules)
  }
  return (args) => {
    switch (args.action) {
      case 'catalog':
        return visiblePrices()
      case 'saveRules':
        return ledger.saveRules(args.rules, args.previous)
      case 'prices':
        return ledger.pricing.list()
      case 'syncPrices':
        return ledger.syncPrices()
      case 'resetPrice':
        return ledger.resetPrice(args.model)
      case 'save':
        return ledger.save(args.model, args)
      case 'rebuild': {
        if (ledger.status.busy) throw Error('busy')
        void ledger.refresh(source, true)
        return ledger.status
      }
      case 'status':
      case 'today':
      case 'report': {
        const { updated, busy, retryAt = 0 } = ledger.status
        if (!busy && Date.now() >= retryAt && Date.now() - updated > 12000) void ledger.refresh(source)
        if (args.action === 'status')
          return {
            ...ledger.status,
            revision: ledger.version,
            pricesRevision: ledger.pricesRevision,
            community: ledger.pricing.community.status,
            warning: ledger.pricing.warning,
          }
        if (args.action === 'today') {
          const today = { action: 'today', timeZone: args.timeZone, billingZone: args.billingZone }
          return reader ? reader.read(today, new Map()) : ledger.report(today)
        }
        const names = new Map(
          !args.view || ['sessions', 'workspaces'].includes(args.view)
            ? (registry?.list() || []).map((w) => [w.path, w.title])
            : [],
        )
        return reader ? reader.read(args, names) : ledger.report(args, names)
      }
      default:
        throw Error('action')
    }
  }
}

export function handler(run) {
  return async (req, res) => {
    res.setHeader('Content-Type', 'application/json; charset=utf-8')
    res.setHeader('Cache-Control', 'no-store')
    try {
      let args
      if (req.method === 'GET') {
        args = Object.fromEntries(new URL(req.url, 'http://localhost').searchParams)
        if (!['status', 'report', 'today', 'prices', 'catalog'].includes(args.action)) throw Error('action')
      } else if (
        req.method === 'POST' &&
        req.headers['x-usage-prism'] === '1' &&
        req.headers['content-type'] === 'application/json'
      ) {
        let body = ''
        req.setEncoding('utf8')
        for await (const chunk of req) {
          body += chunk
          if (body.length > 65536) throw Error('size')
        }
        args = JSON.parse(body)
      } else {
        res.statusCode = 405
        res.end('{}')
        return
      }
      res.end(JSON.stringify(await run(args)))
    } catch (e) {
      const known = [
        'busy',
        'range',
        'timezone',
        'price',
        'model',
        'year',
        'hour',
        'action',
        'size',
        'pricing-changed',
      ].includes(e.message)
      res.statusCode = known ? 400 : 500
      res.end(JSON.stringify({ error: known ? e.message : 'internal' }))
    }
  }
}

export function usageTool(run) {
  const fields = ['input', 'cacheRead', 'cacheWrite', 'output', 'peak']
  return {
    name: 'usage_prism',
    description:
      'Local usage: today, report (from/to YYYY-MM-DD or allTime=true for full history through today, optional model/workspace/provider, hourly buckets, or one hour 0–23 for a single date; IANA timeZone for reporting and billingZone for pricing, both default to Asia/Shanghai without browser preferences), prices (available and historical models, null for unpriced), rebuild. Only on explicit request: save one model with all four prices in CNY/M tokens and peak multiplier (1 to disable).',
    parameters: {
      type: 'object',
      required: ['action'],
      additionalProperties: false,
      properties: {
        action: { type: 'string', enum: ['today', 'report', 'prices', 'rebuild', 'save'] },
        allTime: { type: 'boolean' },
        hourly: { type: 'boolean' },
        hour: { type: 'integer', minimum: 0, maximum: 23 },
        scope: { type: 'string', enum: ['all', 'root', 'children'] },
        ...Object.fromEntries(
          ['from', 'to', 'model', 'workspace', 'provider', 'timeZone', 'billingZone'].map((k) => [
            k,
            { type: 'string' },
          ]),
        ),
        ...Object.fromEntries(fields.map((k) => [k, { type: 'number' }])),
      },
    },
    output: { schema: { type: 'string' }, render: (_, text) => [{ type: 'text', text }] },
    async execute(args) {
      if (args.action === 'prices') {
        const { models, rates } = await run({ action: 'catalog' })
        return JSON.stringify(
          Object.fromEntries(models.map((id) => [id, Object.hasOwn(rates, id) ? rates[id] : null])),
        )
      }
      const result = await run(args)
      if (args.action === 'report') {
        if (result.hours) {
          result.hoursCount = result.hours.length
          result.hours = result.hours.slice(0, 24)
        }
        for (const key of ['sessions', 'models', 'workspaces', 'providers', 'days']) {
          result[key + 'Count'] = result[key].length
          result[key] = result[key].slice(0, 20)
        }
      }
      return JSON.stringify(result)
    },
  }
}

export function apply(ctx) {
  const ledger = new Ledger(dataDir())
  const source = ctx.sessionPersistence
  const reader = new ReportReader(ledger)
  let llm
  const run = operations(ledger, source, ctx.workspaceRegistry, reader, () => llm)
  ctx.effect(
    () => () => {
      ledger.close()
      return reader.close()
    },
    'usage-prism: database',
  )
  ctx.effect(
    () =>
      ctx.webServer.register({
        kind: 'exact',
        auth: 'required',
        path: '/usage-prism',
        handler: handler(run),
      }),
    'usage-prism: API',
  )
  ctx.inject(['tools'], (c) => {
    c.effect(() => c.tools.register(usageTool(run)), 'usage-prism: tool')
  })
  ctx.inject(['llm'], (c) => {
    c.effect(() => {
      llm = c.llm
      ledger.pricesRevision++
      return () => {
        llm = null
        ledger.pricesRevision++
      }
    }, 'usage-prism: model catalog')
    const changed = () => {
      ledger.pricesRevision++
    }
    c.on('llm/adapters-updated', changed)
    c.on('llm/models-updated', changed)
    c.on('llm/stream', (options, next) => observe(ledger, options, next))
  })
  void ledger.syncPrices(true)
  void ledger.refresh(source)
}
