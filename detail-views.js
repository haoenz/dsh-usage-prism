// Detail views shared with the dashboard page.
export function createDetails({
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
}) {
  function heading(key, text, sort, onSort) {
    const active = sort.key === key
    const direction = active ? (sort.ascending ? 'ascending' : 'descending') : undefined
    return h(
      'th',
      { key, scope: 'col', 'aria-sort': direction },
      h(
        'button',
        { type: 'button', className: 'sort-head', onClick: () => onSort(nextSort(sort, key)) },
        text,
        h('span', { 'aria-hidden': true }, active ? (sort.ascending ? '↑' : '↓') : '↕'),
      ),
    )
  }
  const { createElement: h, useState, useEffect } = React
  function PriceRow({ t, model, rate, hidden, onSave }) {
    const form = React.useId()
    const [draft, edit] = useState({}),
      [saving, lock] = useState(false),
      [error, fail] = useState('')
    const name = model || draft.model || '',
      label = model || t('newModel')
    const value = (k) => draft[k] ?? rate?.[k] ?? (k === 'peak' ? 1 : '')
    const change = (e) => {
      edit({ ...draft, [e.target.name]: e.target.value })
      fail('')
    }
    async function submit(e) {
      e.preventDefault()
      if (saving) return
      lock(true)
      fail('')
      try {
        await onSave(priceUpdate(name, Object.fromEntries(fields.map((k) => [k, value(k)]))), !model)
        edit({})
      } catch (e) {
        fail(
          e.message === 'duplicate'
            ? 'duplicatePrice'
            : e.message === 'pricing-changed'
              ? 'priceConflict'
              : 'saveError',
        )
      } finally {
        lock(false)
      }
    }
    return h(
      'tr',
      { hidden },
      h(
        'td',
        null,
        model
          ? h('span', null, model)
          : h('input', {
              form,
              name: 'model',
              value: name,
              autoFocus: true,
              required: true,
              maxLength: 200,
              placeholder: t('model'),
              'aria-label': t('model'),
              onChange: change,
              disabled: saving,
            }),
        model && !rate && h('small', null, t('emptyPrice')),
      ),
      fields.map((k) =>
        h(
          'td',
          { key: k },
          h('input', {
            form,
            type: 'number',
            name: k,
            step: 'any',
            required: true,
            min: k === 'peak' ? 1 : 0,
            max: 1000000,
            'aria-label': label + ' · ' + t(k),
            value: value(k),
            placeholder: '—',
            onChange: change,
            disabled: saving,
          }),
        ),
      ),
      h(
        'td',
        null,
        h(
          'form',
          { id: form, onSubmit: submit },
          h(
            'button',
            {
              type: 'submit',
              className: 'border',
              disabled: saving || !Object.keys(draft).length,
              'aria-label': t('save') + ' · ' + label,
            },
            t(saving ? 'saving' : 'save'),
          ),
          error && h('small', { role: 'alert' }, t(error)),
        ),
      ),
    )
  }
  function Prices({ t, changed, missing, tick }) {
    const [rates, setRates] = useState(null),
      [failed, setFailed] = useState(false)
    const [query, search] = useState(''),
      [adding, add] = useState(false),
      [saved, notify] = useState('')
    const [sort, setSort] = useState({ key: 'label', ascending: true })
    useEffect(() => {
      const c = new AbortController()
      api('?action=prices', null, c.signal)
        .then((r) => {
          if (!c.signal.aborted) {
            setRates(r)
            setFailed(false)
          }
        })
        .catch(() => {
          if (!c.signal.aborted) setFailed(true)
        })
      return () => c.abort()
    }, [tick])
    const retry = () => notice(line(t('failed'), button(t('retry'), changed, { className: 'border' })))
    if (!rates) return failed ? retry() : notice(t('loading'))
    const rows = priceRows(rates, missing, sort),
      term = modelId(query)
    const matches = (r) => r.label.includes(term)
    async function save(update, isNew) {
      if (isNew && rows.some((r) => r.label === update.model)) throw Error('duplicate')
      const { model, rate } = await api('', update)
      setRates((prev) => ({ ...prev, [model]: rate }))
      if (isNew) {
        add(false)
        search('')
      }
      notify(model)
      changed()
    }
    return h(
      'section',
      null,
      h(
        'header',
        null,
        h('h2', null, t('prices') + ' · ' + rows.filter(matches).length),
        line(
          h('input', {
            type: 'search',
            value: query,
            placeholder: t('find'),
            'aria-label': t('find'),
            onChange: (e) => search(e.target.value),
          }),
          button(t(adding ? 'cancel' : 'newModel'), () => add(!adding), { className: 'border' }),
        ),
      ),
      h('p', { className: 'muted' }, t('rule')),
      failed && retry(),
      saved && notice(saved + ' · ' + t('saved')),
      h(
        'div',
        { className: 'scroll price-grid', onChange: () => notify('') },
        h(
          'table',
          { 'aria-label': t('prices') },
          h(
            'thead',
            null,
            h(
              'tr',
              null,
              ['label', ...fields].map((k) => heading(k, t(k === 'label' ? 'model' : k), sort, setSort)),
              h('th', { scope: 'col' }, t('actions')),
            ),
          ),
          h(
            'tbody',
            null,
            adding && h(PriceRow, { key: 'new', t, onSave: save }),
            rows.map(({ label }) =>
              h(PriceRow, {
                key: 'model:' + label,
                t,
                model: label,
                hidden: !label.includes(term),
                rate: Object.hasOwn(rates, label) ? rates[label] : null,
                onSave: save,
              }),
            ),
          ),
        ),
      ),
      !adding && !rows.some(matches) && h('p', { className: 'muted' }, t('noMatch')),
    )
  }
  function Breakdown({ rows, name, t, sort: preferred, onSort, onPick }) {
    const [query, setQuery] = useState(''),
      [limit, setLimit] = useState(60)
    const labelFor = (r) =>
      name === 'kinds'
        ? t(r.key === 'title' ? 'autoTitle' : r.key)
        : r.label || t(name === 'providers' ? 'missingProvider' : 'unknown')
    const listState = React.useMemo(() => {
      const filtered = rows.filter((r) =>
        (labelFor(r) + ' ' + (name === 'workspaces' ? '' : r.key) + ' ' + (r.detail || ''))
          .toLowerCase()
          .includes(query.toLowerCase()),
      )
      const { rows: visible, cols, sort } = tableView(filtered, preferred)
      return { list: sortRows(visible, sort, labelFor), cols, sort }
    }, [rows, name, query, preferred, t])
    const { list, cols, sort } = listState
    return h(
      'section',
      null,
      h(
        'header',
        null,
        h('h2', null, t(name) + ' · ' + list.length),
        name !== 'kinds' &&
          h('input', {
            type: 'search',
            value: query,
            placeholder: t('find'),
            'aria-label': t('find'),
            onChange: (e) => {
              setQuery(e.target.value)
              setLimit(60)
            },
          }),
      ),
      list.length
        ? h(
            'div',
            { className: 'scroll' },
            h(
              'table',
              null,
              h(
                'thead',
                null,
                h(
                  'tr',
                  null,
                  ['label', ...cols].map((k) => heading(k, t(k === 'label' ? name : k), sort, onSort)),
                ),
              ),
              h(
                'tbody',
                null,
                list.slice(0, limit).map((r) => {
                  const label = labelFor(r)
                  return h(
                    'tr',
                    { key: r.key },
                    h(
                      'td',
                      { title: [label, r.detail].filter(Boolean).join(' · ') },
                      onPick && r.key
                        ? button(label, () => onPick(r.key, label), { className: 'cut' })
                        : h('span', { className: 'cut' }, label),
                      name === 'sessions' &&
                        h('small', { className: 'cut' }, (r.parent ? t('child') + ' · ' : '') + r.detail),
                    ),
                    cols.map((k) =>
                      h(
                        'td',
                        { key: k },
                        k === 'cost'
                          ? money(r)
                          : k === 'speed'
                            ? speed(r)
                            : k === 'hit'
                              ? hit(r)
                              : k === 'requests'
                                ? r[k].toLocaleString()
                                : short(r[k]),
                      ),
                    ),
                  )
                }),
              ),
            ),
          )
        : h('p', { className: 'muted' }, t(query && rows.length ? 'noMatch' : 'empty')),
      list.length > limit && button(t('more'), () => setLimit(limit + 60)),
    )
  }
  function Habits({ info, t }) {
    const [focus, point] = useState(null)
    const { requests, streak, start, best, model, children, weekdays, eligible, peak, hours } = info
    const hour = (n) => String(n % 24).padStart(2, '0') + ':00'
    const percent = (n, total = requests) => (total ? ((100 * n) / total).toFixed(1) + '%' : '—')
    const cards = [
      ['streak', streak + ' ' + t('days')],
      ['golden', start === null ? '—' : hour(start) + '–' + hour(start + 3)],
      ['weekday', percent(weekdays)],
      ['agents', percent(children)],
      ['favorite', model || '—'],
    ]
    const max = Math.max(1, ...hours)
    const readHour = (i) =>
      hour(i) + '–' + hour(i + 1) + ' · ' + t('requests') + ' ' + hours[i].toLocaleString()
    return h(
      'section',
      null,
      h(
        'header',
        null,
        h('h2', null, t('habits')),
        h('small', null, t('completed') + ' · ' + requests.toLocaleString()),
      ),
      h(
        'div',
        { className: 'strip facts' },
        cards.map(([k, v]) =>
          h('div', { className: 'metric', key: k }, h('small', null, t(k)), h('b', { title: v }, v)),
        ),
      ),
      requests
        ? h(
            React.Fragment,
            null,
            h(
              'header',
              null,
              h('strong', null, t('hourly')),
              h(
                'small',
                { 'aria-live': 'polite' },
                focus === null
                  ? t('golden') + ' · ' + best.toLocaleString() + ' (' + percent(best) + ')'
                  : readHour(focus),
              ),
            ),
            h(
              'div',
              { className: 'hours', onMouseLeave: () => point(null), onBlur: () => point(null) },
              hours.map((n, i) => {
                const golden = (i - start + 24) % 24 < 3
                return h(
                  'button',
                  {
                    key: i,
                    type: 'button',
                    'aria-label': readHour(i),
                    title: readHour(i),
                    onFocus: () => point(i),
                    onMouseEnter: () => point(i),
                    className: golden ? 'golden' : '',
                    onClick: () => point(i),
                  },
                  h('i', { style: { height: n ? Math.max(2, (n / max) * 100) + '%' : '0' } }),
                  h('small', null, i % 3 === 0 ? String(i).padStart(2, '0') : ''),
                )
              }),
            ),
            line(
              h('small', null, t('weekend') + ' ' + percent(requests - weekdays)),
              eligible > 0 &&
                h(
                  'small',
                  null,
                  t('peakUsage') +
                    ' ' +
                    peak.toLocaleString() +
                    ' / ' +
                    eligible.toLocaleString() +
                    ' · ' +
                    t('offPeak') +
                    ' ' +
                    percent(eligible - peak, eligible),
                ),
            ),
          )
        : h('p', { className: 'muted' }, t('empty')),
      h('p', { className: 'muted' }, t('habitNote')),
    )
  }
  function Overhead({ data, t }) {
    const { overhead, overheadTotal, web } = data
    const label = (k) => t(k === 'title' ? 'autoTitle' : k)
    const summary = (r) =>
      r.requests.toLocaleString() + ' ' + t('calls') + ' · ' + short(r.tokens) + ' Token · ' + money(r)
    return h(
      'section',
      null,
      h('header', null, h('h2', null, t('overhead')), h('strong', null, summary(overheadTotal))),
      h('p', { className: 'muted' }, t('overheadNote')),
      overhead.length
        ? [...overhead]
            .sort((a, b) => b.tokens - a.tokens)
            .map((r) =>
              h(
                'details',
                { key: r.key },
                h('summary', null, label(r.key), h('span', null, summary(r))),
                [...r.models]
                  .sort((a, b) => b.tokens - a.tokens)
                  .map((m) =>
                    h('header', { key: m.key }, m.label || t('unknown'), h('small', null, summary(m))),
                  ),
              ),
            )
        : h('p', { className: 'muted' }, t('empty')),
      web === null
        ? h('small', null, t('webDaily'))
        : h(
            'details',
            null,
            h(
              'summary',
              null,
              t('webTools'),
              h('span', null, web.reduce((s, r) => s + r.calls, 0).toLocaleString() + ' ' + t('calls')),
            ),
            web.map((r) =>
              h(
                'header',
                { key: r.tool },
                t(r.tool),
                h(
                  'small',
                  null,
                  r.calls.toLocaleString() + ' ' + t('calls') + ' · ' + t('errors') + ' ' + r.failed,
                ),
              ),
            ),
            h('small', null, t('webNote')),
          ),
    )
  }
  return { Prices, Breakdown, Habits, Overhead }
}
