export const CNY_PER_USD = 6.7
const key = 'usage-prism.display.v1'
export function normalizeDisplay(raw) {
  const showCost = raw?.showCost !== false,
    showRequests = raw?.showRequests === true
  return {
    currency: raw?.currency === 'USD' ? 'USD' : 'CNY',
    digits: [2, 3, 4].includes(raw?.digits) ? raw.digits : 2,
    compact: raw?.compact !== false,
    showTokens: raw?.showTokens !== false || (!showCost && !showRequests),
    showCost,
    showRequests,
  }
}
export function formatAmount(value, settings, axis = false) {
  const usd = settings.currency === 'USD'
  const amount = usd ? value / CNY_PER_USD : value,
    symbol = usd ? '$' : '¥'
  if (axis && amount >= 1000)
    return (
      symbol +
      new Intl.NumberFormat('en-US', { notation: 'compact', maximumSignificantDigits: 3 }).format(amount)
    )
  if (amount > 0 && amount < 10 ** -settings.digits)
    return axis
      ? symbol + Number(amount.toPrecision(2))
      : '<' + symbol + (10 ** -settings.digits).toFixed(settings.digits)
  return symbol + amount.toFixed(settings.digits)
}
export function createDisplay(React) {
  function read() {
    try {
      return normalizeDisplay(JSON.parse(localStorage.getItem(key)))
    } catch {
      return normalizeDisplay()
    }
  }
  let prefs = read()
  const listeners = new Set()
  const current = () => prefs
  const update = (next) => {
    prefs = next
    for (const fn of listeners) fn()
  }
  const sync = (e) => {
    if (!e.key || e.key === key) update(read())
  }
  function subscribe(fn) {
    if (!listeners.size) {
      window.addEventListener('storage', sync)
      if (!prefs.unsaved) prefs = read()
    }
    listeners.add(fn)
    return () => {
      listeners.delete(fn)
      if (!listeners.size) window.removeEventListener('storage', sync)
    }
  }
  function select(field, value) {
    const next = normalizeDisplay({ ...prefs, [field]: value })
    try {
      localStorage.setItem(key, JSON.stringify(next))
    } catch {
      next.unsaved = true
    }
    update(next)
  }
  return { current, select, useDisplay: () => React.useSyncExternalStore(subscribe, current) }
}
