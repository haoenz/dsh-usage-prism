// Trend view. Pure calculations live in trend-data.js and are re-exported here for the app and tests.
import {
  barOptions,
  lineOptions,
  grains,
  preferenceKey,
  updateTrend,
  trendParts,
  trendHasData,
  legendHidden,
  trendWindow,
  trendAxes,
  trendSeries,
  linePath,
  trendIndex,
  trendTipPosition,
  stackOrder,
} from './trend-data.js'
export {
  DAY,
  parts,
  trendSettings,
  readTrend,
  updateTrend,
  trendParts,
  trendHasData,
  legendHidden,
  resolveGrain,
  trendWindow,
  trendAxes,
  trendSeries,
  linePath,
  trendIndex,
  trendTipPosition,
  trendCount,
  stackOrder,
  trendBucket,
  seriesPoint,
  SPARSE_HOURS,
} from './trend-data.js'

export function createTrend(React, short, useHours, formatCost) {
  const { createElement: h, useState, useEffect, useRef, useMemo } = React
  const color = (k) => 'var(--plot-' + k + ')'
  const num = (n) => n.toLocaleString('en-US')
  const defaultCost = (v, axis = false) =>
    '¥' + (axis && v >= 1000 ? short(v) : v > 0 && v < 0.01 ? Number(v.toPrecision(2)) : v.toFixed(2))
  const cost = (v, axis = false) => (typeof formatCost === 'function' ? formatCost : defaultCost)(v, axis)
  const value = (k, v, axis = false) => {
    if (v == null) return '—'
    if (k === 'cost') return cost(v, axis)
    if (k === 'speed') return (axis ? Number(v.toFixed(2)) : v.toFixed(1)) + ' t/s'
    if (k === 'hit') return (axis ? v : v.toFixed(1)) + '%'
    return k === 'requests' ? (axis && v >= 10000 ? short(v) : num(v)) : short(v)
  }
  function Tooltip({ b, t, available, position, onDrill, onClose, running }) {
    const money = (v) =>
      b.requests && b.unpriced === b.requests ? '—' : value('cost', v) + (b.unpriced ? ' *' : '')
    return h(
      'div',
      { className: 'trend-tip', style: position, role: 'status' },
      h('strong', null, b.title),
      running &&
        h(
          'div',
          { className: 'running-value' },
          h('span', null, running.label),
          h('b', null, running.amount),
        ),
      h(
        'div',
        { className: 'tip-numbers' },
        ...['tokens', ...available].map((k) =>
          h(
            React.Fragment,
            { key: k },
            h('span', null, k !== 'tokens' && h('i', { style: { background: color(k) } }), t(k)),
            h('b', null, short(b[k])),
            h('span', null, money(k === 'tokens' ? b.cost : b.costs[k])),
          ),
        ),
        ...['requests', 'hit', 'speed'].map((k) =>
          h(
            React.Fragment,
            { key: k },
            h('span', null, t(k)),
            h('b', { className: 'span-two' }, value(k, b[k])),
          ),
        ),
      ),
      (b.unpriced > 0 || running?.partial) && h('small', null, t('incompleteCost')),
      onClose &&
        h(
          'div',
          { className: 'tip-actions' },
          h('button', { type: 'button', onClick: onDrill }, t('inspectRange')),
          h('button', { type: 'button', onClick: onClose, 'aria-label': t('closeTip') }, '×'),
        ),
    )
  }
  return function Trend({
    t,
    from,
    to,
    allTime,
    grain,
    choice,
    settings,
    setSettings,
    days,
    hours: included,
    filters,
    tick,
    onDay,
    hour,
  }) {
    const { cumulative } = settings
    const [cursor, point] = useState(null),
      [width, resize] = useState(720)
    const frame = useRef(null),
      beforeClick = useRef([]),
      touch = useRef(false)
    const [pinned, pin] = useState(false)
    const hint = useMemo(
      () => (globalThis.matchMedia?.('(pointer:coarse)').matches ? 'touchHelp' : 'chartHelp'),
      [],
    )
    const dismiss = () => {
      pin(false)
      point(null)
    }
    useEffect(() => {
      const el = frame.current
      const measure = () => {
        if (el.clientWidth) resize(Math.max(244, el.clientWidth))
      }
      measure()
      if (typeof ResizeObserver === 'undefined') return
      const observer = new ResizeObserver(measure)
      observer.observe(el)
      return () => observer.disconnect()
    }, [])
    const change = (key, v) => {
      if (key === 'grain') dismiss()
      const next = updateTrend(settings, key, v)
      try {
        localStorage.setItem(preferenceKey, JSON.stringify(next))
      } catch {
        /* private mode */
      }
      setSettings(next, key)
    }
    const hourly = grain === 'hour'
    const range = hourly && !included ? { from, to, allTime } : null
    const { hours: loaded, error, retry } = useHours(range, filters, days, tick)
    const hours = included ?? loaded
    const waiting = hourly && (!hours || error)
    const rows = hourly ? hours : days
    const buckets = useMemo(
      () => (rows ? trendWindow(rows, from, to, grain).buckets : []),
      [rows, from, to, grain],
    )
    const { available, hidden } = useMemo(
      () => trendParts(buckets, settings.hidden),
      [buckets, settings.hidden],
    )
    const count = buckets.length
    const { bars, line, dense } = trendAxes(settings, count, width)
    const { keys, points, left, right } = useMemo(
      () => trendSeries(buckets, { bars, line, hidden, cumulative }),
      [buckets, bars, line, hidden, cumulative],
    )
    const stacked = bars === 'tokens' || bars === 'cost'
    const hasData = useMemo(() => trendHasData(buckets), [buckets])
    const active = buckets[cursor],
      hasLine = line !== 'off',
      hasBars = bars !== 'off'
    const label = (k) =>
      k === 'tokens' ? 'Token' : t(k === 'week' ? 'byWeek' : k === 'month' ? 'byMonth' : k)
    const lineLabel = (cumulative ? t('cumulative') + ' · ' : '') + label(line)
    const running =
      cumulative && active
        ? {
            label: lineLabel,
            partial: points[cursor].partial,
            amount: value(line, points[cursor].dot) + (points[cursor].partial ? ' *' : ''),
          }
        : null
    const modeNote = settings.line === 'off' && hasLine ? t('barAsLine') : dense ? t('dense') : ''
    const choose = (b) => onDay(b.from, b.to, b.hour)
    const dropdown = (key, options, selected) =>
      h(
        'label',
        null,
        t(key),
        h(
          'select',
          { value: selected, onChange: (e) => change(key, e.target.value) },
          options.map((k) => h('option', { key: k, value: k }, label(k))),
        ),
      )
    function legend(k) {
      const visible = !hidden.includes(k)
      const toggle = (event) => {
        if (event.detail === 2) return
        beforeClick.current = hidden
        change('hidden', legendHidden(hidden, k, event.shiftKey, available))
      }
      return h(
        'button',
        {
          type: 'button',
          key: k,
          'aria-pressed': visible,
          'aria-description': t('legendHelp'),
          title: t('legendHelp'),
          onClick: toggle,
          onDoubleClick: () => change('hidden', legendHidden(beforeClick.current, k, true, available)),
        },
        h('i', { style: { background: color(k) } }),
        t(k),
      )
    }
    const narrow = width < 520,
      pad = narrow ? 48 : 67,
      top = 17,
      bottom = narrow ? 193 : 243
    const x0 = hasBars ? pad : 8,
      x1 = width - (hasLine ? pad : 8),
      step = (x1 - x0) / Math.max(count, 1)
    const center = (i) => x0 + step * (i + 0.5),
      barWidth = Math.max(1, Math.min(52, step * 0.7))
    const y = (v, max) => bottom - ((bottom - top) * v) / max
    const svg = [],
      grid = 'var(--ui-border)',
      ink = 'var(--ui-muted)',
      stroke = color('line')
    const text = (key, x, y, anchor, s, fill = ink) =>
      h('text', { key, x, y, fill, textAnchor: anchor, fontSize: narrow ? 10 : 11 }, s)
    for (let i = 0; i <= 4; i++) {
      const pos = y(i, 4)
      svg.push(
        h('line', {
          key: 'g' + i,
          x1: x0,
          x2: x1,
          y1: pos,
          y2: pos,
          stroke: grid,
          strokeDasharray: i ? '3 4' : undefined,
        }),
      )
      if (hasBars) svg.push(text('l' + i, x0 - 6, pos + 4, 'end', value(bars, (left * i) / 4, true)))
      if (hasLine)
        svg.push(
          text('r' + i, x1 + 6, pos + 4, 'start', value(line, (right * i) / 4, true), color('line-label')),
        )
    }
    const dayTicks = hourly && count > 24 && step * 24 < 100
    const stride = dayTicks
      ? 24 * Math.ceil(65 / (step * 24))
      : hourly
        ? [1, 2, 3, 4, 6, 8, 12, 24].find((s) => s * step >= 48) || 24
        : Math.max(1, Math.ceil((grain === 'month' ? 72 : 56) / step))
    const path = useMemo(
      () => (hasLine ? linePath(points, x0, step, top, bottom, right) : ''),
      [hasLine, points, x0, step, bottom, right],
    )
    const focusIndex = cursor ?? (hourly ? hour : null)
    if (points[focusIndex]) {
      const x = center(focusIndex)
      if (step >= 5)
        svg.push(
          h('rect', {
            key: 'bg',
            x: x - step / 2,
            y: top,
            width: step,
            height: bottom - top,
            fill: hasLine ? color('highlight') : 'var(--ui-soft)',
          }),
        )
      else
        svg.push(
          h('line', {
            key: 'guide',
            x1: x,
            x2: x,
            y1: top,
            y2: bottom,
            stroke: hasLine ? stroke : ink,
            strokeDasharray: '3 3',
          }),
        )
    }
    if (hasBars)
      points.forEach(({ stack, order }, i) => {
        const x = center(i),
          focus = i === focusIndex
        const visible = order ?? keys
        let v = 0
        visible.forEach((k) => {
          const j = keys.indexOf(k),
            n = stack[j]
          if (!n) return
          const height = y(v, left) - y(v + n, left)
          v += n
          svg.push(
            h('rect', {
              key: i + '-' + k,
              x: x - barWidth / 2,
              y: y(v, left),
              width: barWidth,
              height,
              fill: color(k),
              opacity: focus ? 1 : 0.96,
            }),
          )
        })
      })
    const ticks = []
    for (let i = 0; i < count; i += stride) ticks.push(i)
    if (dayTicks && ticks.length) {
      if (ticks.length > 1 && (count - 1 - ticks.at(-1)) * step < 70) ticks.pop()
      ticks.push(count - 1)
    }
    for (const i of ticks) {
      const b = buckets[i],
        x = Math.max(26, Math.min(width - 26, center(i)))
      const date = from.slice(0, 4) === to.slice(0, 4) ? b.from.slice(5) : b.from.slice(2)
      svg.push(text('x' + i, x, bottom + 20, 'middle', dayTicks ? date : b.label))
      if (hourly && !dayTicks && count > 24 && b.hour === 0)
        svg.push(text('d' + i, x, bottom + 34, 'middle', date))
    }
    if (path) {
      for (const [k, c, w] of [
        ['halo', 'var(--ui-bg)', 5],
        ['line', stroke, 2.25],
      ])
        svg.push(
          h('path', {
            key: k,
            d: path,
            fill: 'none',
            stroke: c,
            strokeWidth: w,
            strokeLinejoin: 'round',
            strokeLinecap: 'round',
          }),
        )
      const marker = (i) => {
        const dot = points[i]?.dot
        if (dot != null)
          svg.push(
            h('circle', {
              key: 'p' + i,
              cx: center(i),
              cy: y(dot, right),
              r: i === cursor ? 4.5 : 2.6,
              fill: stroke,
              stroke: 'var(--ui-bg)',
              strokeWidth: i === cursor ? 2 : 1,
            }),
          )
      }
      if (step >= 8) points.forEach((_, i) => marker(i))
      else if (active) marker(cursor)
    }
    function navigate(e) {
      if (e.key === 'Escape') {
        dismiss()
        return
      }
      pin(false)
      if (e.key === 'Enter' && active) {
        e.preventDefault()
        choose(active)
        return
      }
      if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return
      e.preventDefault()
      point(
        e.key === 'Home'
          ? 0
          : e.key === 'End'
            ? count - 1
            : Math.max(0, Math.min(count - 1, (cursor ?? 0) + (e.key === 'ArrowRight' ? 1 : -1))),
      )
    }
    const locate = (e) => {
      const rect = e.currentTarget.getBoundingClientRect()
      return trendIndex((e.clientX - rect.left) / rect.width, count)
    }
    svg.push(
      h('rect', {
        key: 'hot',
        x: x0,
        y: 0,
        width: x1 - x0,
        height: bottom + 36,
        fill: 'transparent',
        onPointerMove: (e) => {
          if (e.pointerType !== 'touch') {
            if (!e.buttons) pin(false)
            point(locate(e))
          }
        },
        onPointerDown: (e) => {
          touch.current = e.pointerType === 'touch'
        },
        onClick: (e) => {
          const i = locate(e)
          if (touch.current && (!pinned || cursor !== i)) {
            pin(true)
            point(i)
          } else choose(buckets[i])
        },
      }),
    )
    return h(
      'section',
      { className: 'combo' },
      h(
        'header',
        null,
        h('h2', null, t('trend')),
        h(
          'div',
          { className: 'row axis-picks' },
          dropdown('bars', barOptions, settings.bars),
          dropdown('line', lineOptions, settings.line),
          dropdown('grain', grains, choice),
          h(
            'button',
            {
              type: 'button',
              className: 'border',
              'aria-pressed': cumulative,
              title: t('cumulativeHelp'),
              onClick: () => change('cumulative', !cumulative),
            },
            t('cumulative'),
          ),
        ),
      ),
      h(
        'header',
        { className: 'legend' },
        h(
          'div',
          { className: 'row' },
          stacked
            ? available.map(legend)
            : hasBars && h('span', null, h('i', { style: { background: color('requests') } }), t('requests')),
          hasLine && h('span', { className: 'line-key' }, h('i'), lineLabel),
          stacked &&
            hidden.length > 0 &&
            h('button', { type: 'button', onClick: () => change('hidden', []) }, t('restoreAll')),
        ),
        h('small', null, label(grain), modeNote ? ' · ' + modeNote : ''),
      ),
      h(
        'div',
        {
          ref: frame,
          className: 'trend-frame',
          onPointerLeave: (e) => {
            if (e.pointerType !== 'touch' && !pinned) dismiss()
          },
          onBlur: (e) => {
            if (!e.currentTarget.contains(e.relatedTarget)) dismiss()
          },
        },
        waiting
          ? h(
              'div',
              { className: 'trend-wait', role: 'status', style: { height: bottom + 42 } },
              error
                ? h(
                    React.Fragment,
                    null,
                    t('failed'),
                    h('button', { type: 'button', className: 'border', onClick: retry }, t('retry')),
                  )
                : t('loading'),
            )
          : h(
              'svg',
              {
                role: 'img',
                tabIndex: 0,
                'aria-label': [t('trend'), label(bars), lineLabel, t(hint)].join(' · '),
                width: '100%',
                height: bottom + 42,
                onFocus: () => point((i) => i ?? 0),
                onKeyDown: navigate,
              },
              svg,
            ),
        !waiting &&
          active &&
          h(Tooltip, {
            b: active,
            t,
            available: stacked ? stackOrder(active, bars).filter((k) => available.includes(k)) : available,
            running,
            position: trendTipPosition(center(cursor), width),
            onClose: pinned ? dismiss : null,
            onDrill: () => choose(active),
          }),
      ),
      h(
        'small',
        { className: 'trend-help' },
        waiting
          ? ' '
          : !hasData
            ? t('empty')
            : hasLine && !path
              ? t('noSeries')
              : (stacked ? t('legendHelp') + ' · ' : '') + t(hint),
      ),
    )
  }
}
