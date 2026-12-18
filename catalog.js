import { displayRate } from './community.js'
export const defaults = { excluded: [], communityAliases: true, stripPrefix: false, aliases: {} }
function safeId(value) {
  if (typeof value !== 'string' || !value.trim() || value.length > 200 || /[\x00-\x1f]/.test(value))
    throw Error('model')
  return value
}
export function validateRules({ excluded, communityAliases, stripPrefix, aliases }) {
  if (
    !Array.isArray(excluded) ||
    !aliases ||
    typeof aliases !== 'object' ||
    Array.isArray(aliases) ||
    typeof communityAliases !== 'boolean' ||
    typeof stripPrefix !== 'boolean'
  )
    throw Error('model')
  const pairs = Object.entries(aliases).map(([a, b]) => [
    safeId(a).trim().toLowerCase(),
    safeId(b).trim().toLowerCase(),
  ])
  if (pairs.some(([a, b]) => a === b)) throw Error('model')
  return {
    excluded: [...new Set(excluded.map(safeId))],
    communityAliases,
    stripPrefix,
    aliases: Object.fromEntries(pairs),
  }
}
// Strip at most one leading namespace, and never before trying the exact ID.
export function matchedId(name, rates, strip) {
  const key = name.trim().toLowerCase()
  return strip && !rates.has(key) && key.includes('/') ? key.slice(key.indexOf('/') + 1) : key
}
export async function loadModels(llm) {
  const providers = llm?.listProviders().map((p) => p.id) ?? []
  const responses = await Promise.allSettled(
    providers.map(async (id) => {
      let timer
      try {
        const timeout = new Promise((_, reject) => {
          timer = setTimeout(() => reject(Error('catalog-timeout')), 5000)
        })
        return (await Promise.race([llm.listModels(id), timeout])).map((m) => m.id)
      } finally {
        clearTimeout(timer)
      }
    }),
  )
  return {
    providers,
    models: responses.flatMap((r) => (r.status === 'fulfilled' ? r.value : [])),
    partial: !llm || responses.some((r) => r.status === 'rejected'),
  }
}
export function catalog(pricing, history, live, rules) {
  const models = new Set(),
    providers = new Set(live.providers)
  for (const row of history) {
    if (row.model) models.add(row.model.trim().toLowerCase())
    if (row.provider) providers.add(row.provider)
  }
  for (const id of live.models) models.add(id.trim().toLowerCase())
  models.delete('')
  const feed = pricing.community.feed,
    rates = new Map(),
    missing = []
  // Shared rate objects retain the actual pricing source even after prefix and alias matching.
  const sources = new Map()
  for (const [key, rate] of feed?.models ?? []) sources.set(rate, key)
  for (const [key, rate] of pricing.manual) sources.set(rate, key)
  for (const model of models) {
    const key = matchedId(model, pricing.rates, rules.stripPrefix),
      entry = pricing.rates.get(key)
    if (!entry) {
      missing.push(model)
      continue
    }
    const target = sources.get(entry) ?? key
    rates.set(model, { ...displayRate(entry, feed), ...(target !== model ? { matched: target } : {}) })
  }
  return {
    models: [...models].sort(),
    providers: [...providers].sort(),
    targets: Object.keys(pricing.list()).sort(),
    rates: Object.fromEntries(rates),
    missing,
    partial: live.partial,
    rules,
  }
}
