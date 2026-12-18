import { beijing, clock, zoneName } from '../shared/time-zones.js'
const key = 'usage-prism.zones.v1'
const defaultSettings = { timeZone: '', billingZone: beijing }
export function readZones(get = () => localStorage.getItem(key)) {
  try {
    const settings = JSON.parse(get())
    return {
      timeZone: settings.timeZone ? zoneName(settings.timeZone) : '',
      billingZone: zoneName(settings.billingZone),
    }
  } catch {
    return defaultSettings
  }
}
export function createZoneControls(React) {
  const { createElement: h, useSyncExternalStore } = React
  let settings = readZones()
  const listeners = new Set()
  const snapshot = () => settings
  function update(value) {
    settings = value
    for (const fn of listeners) fn()
  }
  function sync(e) {
    if (!e.key || e.key === key) update(readZones())
  }
  function subscribe(fn) {
    if (!listeners.size) {
      window.addEventListener('storage', sync)
      if (!settings.unsaved) settings = readZones()
    }
    listeners.add(fn)
    return () => {
      listeners.delete(fn)
      if (!listeners.size) window.removeEventListener('storage', sync)
    }
  }
  function select(field, value) {
    const next = { timeZone: settings.timeZone, billingZone: settings.billingZone, [field]: value }
    try {
      localStorage.setItem(key, JSON.stringify(next))
    } catch {
      next.unsaved = true
    }
    update(next)
  }
  function useZones() {
    const config = useSyncExternalStore(subscribe, snapshot)
    const system = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
    const timeZone = config.timeZone || system
    const local = React.useMemo(() => clock(timeZone), [timeZone])
    return {
      config,
      system,
      today: local(Date.now()).day,
      params: { timeZone, billingZone: config.billingZone },
    }
  }
  function ZoneControl({ t, zones }) {
    const { config, params, system } = zones
    const label = (z) => (z === beijing ? t('beijing') : z.replaceAll('_', ' '))
    function picker(field, name) {
      const options = new Set([
        beijing,
        'UTC',
        system,
        params.timeZone,
        params.billingZone,
        ...(Intl.supportedValuesOf?.('timeZone') ?? [
          'Asia/Tokyo',
          'Europe/London',
          'America/New_York',
          'America/Los_Angeles',
        ]),
      ])
      return h(
        'label',
        null,
        t(name),
        h(
          'select',
          { value: config[field], onChange: (e) => select(field, e.target.value) },
          field === 'timeZone' && h('option', { value: '' }, t('followSystem') + ' · ' + label(system)),
          [...options].map((z) =>
            h('option', { key: z, value: z }, z === beijing ? t('beijing') + ' · ' + z : z),
          ),
        ),
      )
    }
    return h(
      'section',
      { className: 'zone-control' },
      h('h2', null, t('zones')),
      h(
        'div',
        { className: 'zone-select' },
        picker('timeZone', 'statZone'),
        picker('billingZone', 'billZone'),
      ),
      h('small', null, t('zoneNote')),
      config.unsaved && h('small', { role: 'alert' }, t('notStored')),
    )
  }
  return { useZones, ZoneControl }
}
