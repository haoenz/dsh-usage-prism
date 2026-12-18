import { createDetails } from './detail-views.js'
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
  const { Heatmap, formatTokens: short } = makeCharts(React)
  const Trend = createTrend(React, short, useHours)
  const HabitView = createHabitView(React, short, activityLevels)
  const id = 'usage-prism'
  const day = (ms) => new Date(ms + 28800000).toISOString().slice(0, 10)
  const hit = (r) => {
    const v = metricValue(r, 'hit')
    return v == null ? '—' : v.toFixed(1) + '%'
  }
  const speed = (r) => {
    const v = metricValue(r, 'speed')
    return v == null ? '—' : v.toFixed(1) + ' t/s'
  }
  const money = (r) =>
    r.unpriced && r.unpriced === r.requests ? '—' : '¥' + r.cost.toFixed(2) + (r.unpriced ? ' *' : '')
  const button = (text, onClick, props = {}) => h('button', { type: 'button', onClick, ...props }, text)
  const notice = (text) => (text ? h('div', { className: 'notice', role: 'status' }, text) : null)
  const line = (...children) => h('div', { className: 'row' }, ...children)
  const style = () => h('style', null, css)
  const icon = () =>
    h(
      'svg',
      {
        width: 18,
        height: 18,
        viewBox: '0 0 36 36',
        'aria-hidden': true,
        fill: 'none',
        stroke: 'currentColor',
        strokeWidth: 2.8,
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
      },
      h('path', { d: 'M16 5 4 27h24L16 5ZM8 20h7l16-7.5M25 20h6m-4 3.5 4 1.5' }),
    )
  const { api, useReport, useStatus, poll } = createHooks(React)
  const { Prices, Breakdown, Habits, Overhead } = createDetails({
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
  function Badge({ wide, t, open }) {
    const status = useStatus()
    const { data, error } = useReport('?action=today', status.revision + ':' + day(Date.now()))
    const label =
      error || status.offline
        ? t('failed')
        : !data
          ? t('loading')
          : `${short(data.total.tokens)} · ${money(data.total)}`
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
          h('span', { key: 'i' }, icon()),
          wide && h('span', { key: 'l' }, t('todayUsage')),
          wide &&
            h('b', { key: 'n' }, (status.errors || status.warning ? '! ' : status.busy ? '… ' : '') + label),
        ],
        open,
        { className: 'usi badge', title: hint, 'aria-label': hint },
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
  function Page({ t, close }) {
    const today = day(Date.now()),
      year = +today.slice(0, 4)
    const [tab, go] = useState('overview'),
      [period, setPeriod] = useState('month')
    const [sorts, setSorts] = useState({})
    const [custom, setCustom] = useState([today, today]),
      [heatYear, setYear] = useState(year),
      [filter, setFilter] = useState(null)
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
      void poll()
    }
    const range = periodRange(period, today, custom)
    const { from, to, allTime } = range
    const valid =
      allTime || (from && to && from <= to && Date.parse(to) - Date.parse(from) <= 3660 * 86400000)
    const filters = { scope, ...filter?.query, ...route, ...(chosen ? { session: chosen.id } : {}) }
    const showRoutes = tab === 'overview' || tab === 'habits'
    const request = { ...range, view: tab, filters, hour, routes: showRoutes, profile: tab === 'habits' }
    const {
      data,
      error,
      pending,
      view = request,
    } = useReport(valid ? reportQuery(request) : '', version, { view: request })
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
          line(icon(), h('h1', null, t('title')), h('small', null, t('tz'))),
          line(button(t('retry'), refresh), button('← ' + t('close'), close, { className: 'border' })),
        ),
        h(
          'nav',
          null,
          seg(
            ['overview', 'models', 'providers', 'workspaces', 'sessions', 'habits', 'overhead', 'prices'],
            tab,
            go,
          ),
        ),
        status.warning && notice(t('pricingInvalid')),
        status.offline && notice(t('failed')),
status.telemetryErrors>0 && notice(t('recordFailed')+' · '+status.telemetryErrors),
        status.errors > 0 &&
          notice((status.lastError === 'list' ? t('listFailed') : t('partial')) + ' · ' + status.errors),
        tab === 'prices' &&
          error &&
          notice(line(t('failed'), button(t('retry'), refresh, { className: 'border' }))),
        tab === 'prices'
          ? h(Prices, { t, tick:tick+':'+status.pricesRevision, missing: data?.missing || [], changed: refresh })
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
                    t(key === 'model' ? 'models' : 'providers') + ' · ' + (route[key] || t('missingProvider'))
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
                                title: key === 'tokens' ? short(summary.tokens) : t('detail'),
                              },
                              h('small', null, t(key)),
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
                                      line(t('failed'), button(t('retry'), refresh, { className: 'border' })),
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
                        h('p', { className: 'muted' }, t('detail')),
                        h(
                          'div',
                          { className: 'sync-status' },
                          status.busy &&
                            line(
                              t('syncing'),
                              status.total ? `${status.done} / ${status.total}` : '…',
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
