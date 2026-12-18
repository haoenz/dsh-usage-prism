import { createDisplay, formatAmount } from './display.js'
import { createSettingsView } from './settings-view.js'
import { createDetails } from './detail-views.js'
import { createZoneControls } from './zone-controls.js'
import { createHooks } from './hooks.js'
export function periodRange(period, today, custom) {
  if (period === 'allTime') return { allTime: true }
  if (period === 'custom') return { from: custom[0], to: custom[1] }
  const from =
    period === 'year'
      ? today.slice(0, 4) + '-01-01'
      : new Date(Date.parse(today) - { today: 0, week: 6, month: 29 }[period] * 86400000)
          .toISOString()
          .slice(0, 10)
  return { from, to: today }
}

export function reportQuery({
  from,
  to,
  allTime,
  year,
  filters,
  hour,
  hourly = false,
  routes = false,
  profile = false,
  view,
}) {
  const params = { action: 'report', ...(allTime ? { allTime: '1' } : { from, to }), ...filters }
  if (year != null) params.year = year
  if (view) params.view = view
  if (routes) params.routes = '1'
  if (profile) params.profile = '1'
  if (hourly || (!allTime && from === to && (!view || view === 'overview')))
    params.hourly = hourly === 'trend' ? 'trend' : '1'
  if (hour != null) params.hour = hour
  return '?' + new URLSearchParams(params)
}

const defaultSort = { key: 'tokens', ascending: false }
const namesOrder = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' })
export function routeOptions(pairs, key, selection) {
  const values = new Set()
  for (const pair of pairs) {
    if (key === 'model' && selection.provider != null && selection.provider !== pair.provider) continue
    values.add(pair[key])
  }
  if (selection[key] != null) values.add(selection[key])
  return [...values].sort(namesOrder.compare)
}
export function selectRoute(pairs, current, key, value) {
  const next = { ...current }
  if (value == null) delete next[key]
  else next[key] = value
  if (
    key === 'provider' &&
    next.provider != null &&
    next.model != null &&
    !pairs.some((p) => p.provider === next.provider && p.model === next.model)
  )
    delete next.model
  return next
}

export function nextSort(current, key) {
  return { key, ascending: current.key === key ? !current.ascending : key === 'label' }
}
function metricValue(r, key) {
  if (key === 'hit') {
    const input = r.input + r.cacheRead + r.cacheWrite
    return input ? (100 * r.cacheRead) / input : null
  }
  if (key === 'speed') return r.ms ? (1000 * r.generated) / r.ms : null
  if (key === 'cost' && r.unpriced && r.unpriced === r.requests) return null
  return r[key]
}
export function sortRows(rows, { key, ascending } = defaultSort, label = (r) => r.label) {
  const value = key === 'label' ? label : (r) => metricValue(r, key)
  return [...rows].sort((a, b) => {
    const x = value(a),
      y = value(b)
    if (x == null || y == null) return Number(x == null) - Number(y == null)
    const diff = key === 'label' ? namesOrder.compare(x, y) : x - y
    return ascending ? diff : -diff
  })
}

const tableMetrics = [
  'cost',
  'tokens',
  'requests',
  'input',
  'cacheRead',
  'cacheWrite',
  'output',
  'hit',
  'speed',
]
export function tableView(filtered, preferred = defaultSort) {
  // Work on raw values before pagination. Unavailable prices and measurements are not zero.
  const rows = filtered.filter((r) =>
    tableMetrics.some((k) => {
      const value = metricValue(r, k)
      return value != null && value !== 0
    }),
  )
  const cols = tableMetrics.filter((k) => rows.some((r) => metricValue(r, k) !== 0))
  const sort =
    preferred.key === 'label' || cols.includes(preferred.key)
      ? preferred
      : cols.includes('tokens')
        ? defaultSort
        : { key: cols.includes('requests') ? 'requests' : (cols[0] ?? 'label'), ascending: false }
  return { rows, cols, sort }
}

const fields = ['input', 'cacheRead', 'cacheWrite', 'output', 'peak']
const modelId = (name) => name.trim().toLowerCase()
export function priceRows(rates, missing, sort = { key: 'label', ascending: true }) {
  const pending = [...new Set(missing.map(modelId))].filter((id) => id && !Object.hasOwn(rates, id))
  const unknown = pending.map((label) => ({ label }))
  const priced = Object.entries(rates).map(([label, rate]) => ({ label, ...rate }))
  return [...sortRows(unknown, sort), ...sortRows(priced, sort)]
}
export function priceUpdate(model, values) {
  const result = { action: 'save', model: modelId(model) }
  if (!result.model || result.model.length > 200) throw Error('model')
  for (const key of fields) {
    const raw = values[key],
      n = Number(raw)
    if (
      raw == null ||
      String(raw).trim() === '' ||
      !Number.isFinite(n) ||
      n < (key === 'peak' ? 1 : 0) ||
      n > 1000000
    )
      throw Error('price')
    result[key] = n
  }
  return result
}

export function plugin(
  React,
  css,
  strings,
  makeCharts,
  { createTrend, readTrend, resolveGrain, createHabitView, activityLevels },
) {
  const { createElement: h, useState } = React
  const display = createDisplay(React)
  const SettingsView = createSettingsView(React)
  const short = (v) => (display.current().compact ? formatTokens(v) : v.toLocaleString('en-US'))
  const displayCost = (v, axis) => formatAmount(v, display.current(), axis)
  const { Heatmap, formatTokens } = makeCharts(React, displayCost, short)
  const Trend = createTrend(React, short, useHours, displayCost)
  const HabitView = createHabitView(React, short, activityLevels, displayCost)
  const id = 'usage-prism'
  const { useZones, ZoneControl } = createZoneControls(React)
  const hit = (r) => {
    const v = metricValue(r, 'hit')
    return v == null ? '—' : v.toFixed(1) + '%'
  }
  const speed = (r) => {
    const v = metricValue(r, 'speed')
    return v == null ? '—' : v.toFixed(1) + ' t/s'
  }
  const money = (r) =>
    r.unpriced && r.unpriced === r.requests ? '—' : displayCost(r.cost) + (r.unpriced ? ' *' : '')
  const button = (text, onClick, props = {}) => h('button', { type: 'button', onClick, ...props }, text)
  const notice = (text) => (text ? h('div', { className: 'notice', role: 'status' }, text) : null)
  const line = (...children) => h('div', { className: 'row' }, ...children)
  const style = () => h('style', null, css)
  const { api, useReport, useStatus, poll } = createHooks(React)
  const { Prices, Breakdown, Habits, Overhead, CommunitySettings } = createDetails({
    React,
    api,
    button,
    notice,
    line,
    short,
    hit,
    speed,
    money,
    fields,
    modelId,
    priceRows,
    priceUpdate,
    nextSort,
    tableView,
    sortRows,
    defaultSort,
  })
  function useHours(range, filters, days, tick) {
    const [retry, bump] = useState(0)
    const query = range ? reportQuery({ ...range, filters, hourly: 'trend' }) : ''
    // Use the main poll as a change signal, not a second timer for every chart.
    const revision = React.useMemo(
      () => (range ? JSON.stringify(days.filter((r) => r.date >= range.from && r.date <= range.to)) : ''),
      [days, range?.from, range?.to],
    )
    const { data, error } = useReport(query, tick + ':' + retry + ':' + revision)
    return { hours: data?.hours, error, retry: () => bump((n) => n + 1) }
  }
  function TrendPanel({ auto, ...props }) {
    const [settings, configure] = useState(readTrend),
      [useAuto, setAuto] = useState(auto)
    const choice = useAuto ? 'auto' : settings.grain
    const grain = resolveGrain(props.from, props.to, choice)
    const setSettings = (next, key) => {
      configure(next)
      if (key === 'grain') setAuto(false)
    }
    return h(Trend, { ...props, settings, setSettings, grain, choice })
  }
  const spinner = () =>
    h(
      'svg',
      {
        key: 'spinner',
        className: 'usi-spinner',
        width: 14,
        height: 14,
        viewBox: '0 0 16 16',
        'aria-hidden': true,
      },
      h('circle', {
        cx: 8,
        cy: 8,
        r: 6,
        fill: 'none',
        stroke: 'currentColor',
        strokeWidth: 2,
        opacity: 0.18,
      }),
      h(
        'path',
        {
          d: 'M8 2a6 6 0 0 1 6 6',
          fill: 'none',
          stroke: 'currentColor',
          strokeWidth: 2.3,
          strokeLinecap: 'round',
        },
        h('animateTransform', {
          attributeName: 'transform',
          type: 'rotate',
          from: '0 8 8',
          to: '360 8 8',
          dur: '0.8s',
          repeatCount: 'indefinite',
        }),
      ),
    )
  function Badge({ wide, t, open }) {
    const status = useStatus()
    const prefs = display.useDisplay()
    const { params, today } = useZones()
    const { data, error } = useReport(
      '?action=today&' + new URLSearchParams(params),
      status.revision + ':' + today,
    )
    const loading = !data && !error && !status.offline
    const busy = status.busy || loading
    const label =
      error || status.offline
        ? t('failed')
        : !data
          ? t('loading')
          : [
              prefs.showTokens && short(data.total.tokens),
              prefs.showCost && money(data.total),
              prefs.showRequests && data.total.requests.toLocaleString() + ' ' + t('requests'),
            ]
              .filter(Boolean)
              .join(' · ')
    const hint =
      t('title') +
      ' · ' +
      label +
      (status.busy ? ' · ' + t('syncing') : '') +
      (status.errors ? ' · ' + t(status.lastError === 'list' ? 'listFailed' : 'partial') : '') +
      (data?.total.unpriced ? ' · ' + data.total.unpriced + t('missing') : '') +
      (status.warning ? ' · ' + t('pricingInvalid') : '')
    return h(
      React.Fragment,
      null,
      style(),
      button(
        [
          h('span', { key: 'indicator', className: 'spinner-slot' }, busy && spinner()),
          h('span', { key: 'l' }, t(wide ? 'todayUsage' : 'usageShort')),
          wide && !loading && h('b', { key: 'n' }, (status.errors || status.warning ? '! ' : '') + label),
        ],
        open,
        {
          className: wide ? 'usi badge' : 'usi badge compact',
          title: hint,
          'aria-label': hint,
          'aria-busy': !!busy,
        },
      ),
    )
  }
  function RouteFilters({ pairs, route, change, t }) {
    function picker(key, all, title) {
      const options = routeOptions(pairs, key, route)
      // The empty provider key is a real group, distinct from the unfiltered option.
      return h(
        'select',
        {
          'aria-label': t(title),
          value: route[key] == null ? '' : '=' + route[key],
          onChange: (e) =>
            change(selectRoute(pairs, route, key, e.target.value ? e.target.value.slice(1) : null)),
        },
        h('option', { value: '' }, t(all)),
        options.map((v) => h('option', { key: v, value: '=' + v }, v || t('missingProvider'))),
      )
    }
    return h(
      React.Fragment,
      null,
      picker('provider', 'allProviders', 'providers'),
      picker('model', 'allModels', 'models'),
      (route.provider != null || route.model != null) &&
        button('×', () => change({}), {
          className: 'border',
          'aria-label': t('clearRoute'),
          title: t('clearRoute'),
        }),
    )
  }
  function MetricName({ name, t }) {
    const id = React.useId()
    const [at, place] = useState(null)
    React.useEffect(() => {
      if (!at) return
      const dismiss = () => place(null)
      window.addEventListener('scroll', dismiss, true)
      window.addEventListener('resize', dismiss)
      return () => {
        window.removeEventListener('scroll', dismiss, true)
        window.removeEventListener('resize', dismiss)
      }
    }, [at])
    if (name !== 'hit' && name !== 'speed') return t(name)
    function show(e) {
      const r = e.currentTarget.getBoundingClientRect()
      place({
        left: Math.max(10, Math.min(r.left, window.innerWidth - 278)),
        ...(r.bottom + 92 > window.innerHeight ? { bottom: window.innerHeight - r.top } : { top: r.bottom }),
      })
    }
    return h(
      'span',
      {
        onMouseLeave: (e) => {
          if (!e.currentTarget.contains(document.activeElement)) place(null)
        },
      },
      t(name),
      h(
        'button',
        {
          type: 'button',
          className: 'metric-help',
          'aria-label': t(name) + ' · ' + t('metricHelp'),
          'aria-describedby': at ? id : undefined,
          onFocus: show,
          onMouseEnter: show,
          onClick: show,
          onBlur: () => place(null),
          onKeyDown: (e) => {
            if (e.key === 'Escape') place(null)
          },
        },
        '?',
      ),
      at && h('span', { id, role: 'tooltip', className: 'metric-tip', style: at }, t(name + 'Note')),
    )
  }
  function Preferences({ catalog, t, refresh, displayPrefs }) {
    const [pending, lock] = useState(false),
      [error, fail] = useState('')
    const [saved, save] = useState(null)
    const rules = saved?.source === catalog.rules ? saved.rules : catalog.rules
    async function change(key, value) {
      if (!Object.hasOwn(rules, key)) {
        display.select(key, value)
        return
      }
      if (pending) return
      lock(true)
      fail('')
      try {
        const next = await api('', {
          action: 'saveRules',
          previous: rules,
          rules: { ...rules, [key]: value },
        })
        save({ source: catalog.rules, rules: next })
      } catch (e) {
        fail(e.message === 'pricing-changed' ? 'priceConflict' : 'saveError')
      } finally {
        await refresh()
        lock(false)
      }
    }
    return h(
      React.Fragment,
      null,
      h('p', { className: 'muted' }, t('ruleScope')),
      h(
        'div',
        { 'aria-busy': pending, inert: pending || undefined },
        h(SettingsView, { t, catalog, prefs: { ...displayPrefs, ...rules }, change }),
      ),
      pending && notice(t('syncRules')),
      error && notice(t(error)),
      displayPrefs.unsaved && notice(t('notStored')),
    )
  }
  function Page({ t, close }) {
    const displayPrefs = display.useDisplay()
    const zones = useZones()
    const today = zones.today,
      year = +today.slice(0, 4)
    const [tab, go] = useState('overview'),
      [period, setPeriod] = useState('month')
    const [sorts, setSorts] = useState({})
    const [custom, setCustom] = useState([today, today]),
      [selectedYear, setYear] = useState(null),
      [filter, setFilter] = useState(null)
    const heatYear = selectedYear ?? year
    const [tick, bump] = useState(0),
      [route, setRoute] = useState({})
    const [chosen, setChosen] = useState(null)
    const [scope, setScope] = useState('all')
    const [heatMetric, setHeatMetric] = useState('tokens')
    const [hour, setHour] = useState(null),
      [auto, setAuto] = useState(0)
    const selectPeriod = (k) => {
      setPeriod(k)
      setHour(null)
      setAuto((n) => (k === 'today' ? n + 1 : 0))
    }
    const onDay = (date, end = date, slot = null) => {
      setCustom([date, end])
      setPeriod('custom')
      setHour(slot)
      setAuto((n) => n + 1)
    }
    const status = useStatus()
    const version = tick + ':' + status.revision
    const refresh = () => {
      bump((v) => v + 1)
      return poll()
    }
    const range = periodRange(period, today, custom)
    const { from, to, allTime } = range
    const valid =
      allTime || (from && to && from <= to && Date.parse(to) - Date.parse(from) <= 3660 * 86400000)
    const filters = {
      ...zones.params,
      scope,
      ...filter?.query,
      ...route,
      ...(chosen ? { session: chosen.id } : {}),
    }
    const showCatalog = tab === 'settings' || tab === 'prices'
    const { data: catalog, error: catalogError } = useReport(
      showCatalog ? '?action=catalog' : '',
      version + ':' + status.pricesRevision,
    )
    const showRoutes = tab === 'overview' || tab === 'habits'
    const request = { ...range, view: tab, filters, hour, routes: showRoutes, profile: tab === 'habits' }
    const {
      data,
      error,
      pending,
      view = request,
    } = useReport(valid && !showCatalog ? reportQuery(request) : '', version, { view: request })
    const { hour: slot } = view,
      shownYear = heatYear
    const calendarQuery =
      tab === 'overview' && valid
        ? reportQuery({ view: 'calendar', year: heatYear, filters, from: today, to: today })
        : ''
    const { data: calendar, error: calendarError } = useReport(calendarQuery, version)
    const start = data?.from ?? today,
      end = data?.to ?? today
    const seg = (keys, current, select) =>
      line(...keys.map((k) => button(t(k), () => select(k), { key: k, 'aria-pressed': k === current })))
    const summary = data?.total
    const previous = calendar?.previousYear,
      next = Math.min(calendar?.nextYear ?? year, year)
    const yearButton = (arrow, target) =>
      button(arrow, () => setYear(target), { title: String(target), 'aria-label': String(target) })
    const charts = {
      days: data?.days,
      from: start,
      to: end,
      today,
      year: shownYear,
      zh: t('language') === 'zh',
      onDay,
    }
    const page = React.useRef(null)
    function openRecord(r, label) {
      if (page.current) page.current.scrollTop = 0
      if (r.session) {
        setChosen({ id: r.session, label })
        go('sessions')
      } else {
        onDay(r.day, r.end ?? r.day, r.hour ?? slot)
        go('overview')
      }
    }
    const drill = { models: 'model', workspaces: 'workspace', providers: 'provider' }
    const detail = (name) =>
      h(Breakdown, {
        key: name,
        rows: data[name],
        name,
        t,
        sort: sorts[name] ?? defaultSort,
        onSort: (next) => setSorts((prev) => ({ ...prev, [name]: next })),
        onPick: drill[name]
          ? (key, label) => {
              if (name === 'workspaces') setFilter({ label, query: { workspace: key } })
              else setRoute({ ...route, [drill[name]]: key })
              go('sessions')
            }
          : null,
      })
    const metrics = summary && [
      ['cost', money(summary)],
      ['tokens', short(summary.tokens)],
      ['requests', summary.requests.toLocaleString()],
      ['hit', hit(summary)],
      ['speed', speed(summary)],
    ]
    return h(
      'div',
      { className: 'usi page', ref: page },
      style(),
      h(
        'main',
        null,
        h(
          'header',
          null,
          h('h1', null, t('title')),
          line(button(t('retry'), refresh), button('← ' + t('close'), close, { className: 'border' })),
        ),
        h(
          'nav',
          null,
          seg(
            [
              'overview',
              'models',
              'providers',
              'workspaces',
              'sessions',
              'habits',
              'overhead',
              'prices',
              'settings',
            ],
            tab,
            go,
          ),
        ),
        status.warning && notice(t('pricingInvalid')),
        status.offline && notice(t('failed')),
        status.telemetryErrors > 0 && notice(t('recordFailed') + ' · ' + status.telemetryErrors),
        status.errors > 0 &&
          notice((status.lastError === 'list' ? t('listFailed') : t('partial')) + ' · ' + status.errors),
        showCatalog &&
          catalogError &&
          notice(line(t('failed'), button(t('retry'), refresh, { className: 'border' }))),
        showCatalog && catalog?.partial && notice(t('partialCatalog')),
        tab === 'settings'
          ? h(
              React.Fragment,
              null,
              catalog
                ? h(Preferences, { t, refresh, catalog, displayPrefs })
                : !catalogError && notice(t('loading')),
              h(ZoneControl, { zones, t }),
              h(CommunitySettings, { t, info: status.community, changed: refresh }),
            )
          : tab === 'prices'
            ? catalog
              ? h(Prices, { t, missing: catalog.missing, rates: catalog.rates, changed: refresh })
              : !catalogError && notice(t('loading'))
            : h(
                React.Fragment,
                null,
                h(
                  'header',
                  null,
                  seg(['today', 'week', 'month', 'year', 'allTime', 'custom'], period, (k) => {
                    if (k === 'custom' && period !== 'custom') setCustom(allTime ? [start, end] : [from, to])
                    selectPeriod(k)
                  }),
                  h(
                    'div',
                    { className: 'row scope-picks' },
                    h(
                      'select',
                      {
                        value: scope,
                        'aria-label': t('sessionScope'),
                        onChange: (e) => setScope(e.target.value),
                      },
                      ['all', 'root', 'children'].map((k) => h('option', { key: k, value: k }, t(k))),
                    ),
                    showRoutes && h(RouteFilters, { pairs: data?.routes ?? [], route, change: setRoute, t }),
                  ),
                ),
                period === 'custom' &&
                  line(
                    ...custom.map((d, i) =>
                      h('input', {
                        key: i,
                        'aria-label': t(i ? 'to' : 'from'),
                        type: 'date',
                        value: d,
                        onChange: (e) => {
                          setHour(null)
                          setCustom(custom.map((v, j) => (i === j ? e.target.value : v)))
                        },
                      }),
                    ),
                    hour !== null &&
                      button(
                        '× ' + String(hour).padStart(2, '0') + ':00 · ' + t('wholeDay'),
                        () => setHour(null),
                        { className: 'border' },
                      ),
                    button(t('reset'), () => selectPeriod('month')),
                  ),
                !showRoutes &&
                  Object.keys(route).map((key) => {
                    const label =
                      t(key === 'model' ? 'models' : 'providers') +
                      ' · ' +
                      (route[key] || t('missingProvider'))
                    return button('× ' + label, () => setRoute(selectRoute([], route, key, null)), {
                      key,
                      'aria-label': t('back') + ' · ' + label,
                      className: 'cut border',
                    })
                  }),
                filter &&
                  button('× ' + filter.label, () => setFilter(null), {
                    title: t('back'),
                    'aria-label': t('back'),
                    className: 'cut border',
                  }),
                chosen &&
                  button('× ' + t('sessions') + ' · ' + chosen.label, () => setChosen(null), {
                    className: 'cut border',
                    title: t('back'),
                  }),
                !valid
                  ? notice(t('invalid'))
                  : !data
                    ? error
                      ? notice(line(t('failed'), button(t('retry'), refresh, { className: 'border' })))
                      : notice(t('loading'))
                    : h(
                        React.Fragment,
                        null,
                        error &&
                          notice(line(t('failed'), button(t('retry'), refresh, { className: 'border' }))),
                        pending && h('small', { role: 'status', className: 'report-pending' }, t('loading')),
                        h(
                          'div',
                          { 'aria-busy': !!pending, inert: pending || undefined },

                          data.missing.length > 0 &&
                            notice(
                              button(t('unpriced') + data.missing.join(', ') + ' →', () => go('prices'), {
                                className: 'border',
                              }),
                            ),
                          h(
                            'div',
                            { className: 'strip' },
                            metrics.map(([key, value]) =>
                              h(
                                'div',
                                {
                                  key,
                                  className: 'metric',
                                  title: key === 'tokens' ? summary.tokens.toLocaleString() : undefined,
                                },
                                h('small', null, h(MetricName, { name: key, t })),
                                h('b', null, value),
                              ),
                            ),
                          ),
                          view.allTime && !summary.requests
                            ? h('p', { className: 'muted' }, t('allTime') + ' · ' + t('empty'))
                            : h(
                                'p',
                                { className: 'muted' },
                                [
                                  slot === null
                                    ? start + ' — ' + end
                                    : start +
                                      ' ' +
                                      String(slot).padStart(2, '0') +
                                      ':00–' +
                                      String(slot + 1).padStart(2, '0') +
                                      ':00',
                                  ...fields
                                    .slice(0, 4)
                                    .filter((k) => summary[k] !== 0)
                                    .map((k) => t(k) + ' ' + short(summary[k])),
                                ].join(' · '),
                              ),
                          tab === 'overview'
                            ? h(
                                React.Fragment,
                                null,
                                (!view.allTime || summary.requests > 0) &&
                                  h(TrendPanel, {
                                    ...charts,
                                    key: start + end + ':' + auto,
                                    t,
                                    hour: slot,
                                    hours: data.hours,
                                    auto: !!auto,
                                    allTime: view.allTime,
                                    filters: view.filters,
                                    tick: version,
                                  }),
                                h(
                                  'section',
                                  null,
                                  h(
                                    'header',
                                    null,
                                    line(
                                      h('h2', null, t('activity')),
                                      previous != null && yearButton('‹', previous),
                                      shownYear,
                                      next > shownYear && yearButton('›', next),
                                    ),
                                    seg(['tokens', 'cost', 'requests'], heatMetric, setHeatMetric),
                                  ),
                                  calendarError
                                    ? notice(
                                        line(
                                          t('failed'),
                                          button(t('retry'), refresh, { className: 'border' }),
                                        ),
                                      )
                                    : calendar && !pending
                                      ? h(Heatmap, { ...charts, days: calendar.days, metric: heatMetric })
                                      : notice(t('loading')),
                                ),
                              )
                            : tab === 'habits'
                              ? h(
                                  React.Fragment,
                                  null,
                                  h(Habits, { info: data.habits, t }),
                                  data.habits.profile &&
                                    data.habits.requests > 0 &&
                                    h(HabitView, {
                                      p: data.habits.profile,
                                      t,
                                      total: data.habits.requests,
                                      sessions: data.sessions,
                                      open: openRecord,
                                    }),
                                )
                              : tab === 'overhead'
                                ? h(React.Fragment, null, h(Overhead, { data, t }), detail('kinds'))
                                : detail(tab),
                          h(
                            'div',
                            { className: 'sync-status' },
                            status.busy &&
                              line(
                                spinner(),
                                t('syncing'),
                                status.total ? `${status.done} / ${status.total}` : null,
                                h('progress', {
                                  max: status.total || 1,
                                  value: status.total ? status.done : undefined,
                                }),
                              ),
                          ),
                        ),
                      ),
              ),
      ),
    )
  }
  return {
    inject: ['slots', 'locale', 'layout'],
    apply(ctx) {
      ctx.effect(() => ctx.locale.register(id, strings), 'usage-prism: language')
      ctx.slots.inject('main', () =>
        ctx.slots.register(
          {
            name: 'main',
            key: id,
            locale: id,
            inject: () => ({ close: () => ctx.layout.selectPanel(null) }),
          },
          Page,
        ),
      )
      ctx.slots.inject('sidebar.footer.action', () =>
        ctx.slots.register(
          {
            name: 'sidebar.footer.action',
            id,
            order: 30,
            locale: id,
            inject: () => ({ open: () => ctx.layout.selectPanel(id) }),
          },
          Badge,
        ),
      )
    },
  }
}
