// Pure ESM charts. React is provided by the host.
export function formatTokens(n) {
  const units=['','K','M','B','T']
  let i=0
  while (i<units.length-1 && Math.round(n*100)>=100000) { n/=1000; i++ }
  return Number(n.toFixed(2))+units[i]
}

// Rank only positive days in this year. Assign tied values the midpoint of their rank span.
export function activityLevels(values) {
  const active = values.filter(v => Number.isFinite(v) && v > 0).sort((a, b) => a - b);
  const levels = new Map();
  for (let start = 0; start < active.length;) {
    let end = start + 1;
    while (end < active.length && active[end] === active[start]) end++;
    const percentile = (start + end) / (2 * active.length);
    levels.set(active[start], 1 + Math.floor(4 * percentile));
    start = end;
  }
  return values.map(v => levels.get(v) ?? 0);
}

export function activityGrid(year) {
  const start = new Date(Date.UTC(year, 0, 1));
  const yearDay = (start.getUTCDay() + 6) % 7; // Monday = 0
  const totalDays = Math.round((new Date(Date.UTC(year + 1, 0, 1)) - start) / 86400000);
  const weeks = Math.ceil((yearDay + totalDays) / 7);
  const CELL = 12, GAP = 3, STEP = CELL + GAP, LEFT = 28, TOP = 20;
  const gridH = 7 * STEP - GAP;
  const W = LEFT + weeks * STEP - GAP + 2, H = TOP + gridH + 17;
  // Scale both axes together; keep the original cell size as the touch/scroll minimum.
  const svg = { viewBox: '0 0 ' + W + ' ' + H, style: { display: 'block', width: '100%', minWidth: W, height: 'auto' } };
  return { start, yearDay, totalDays, weeks, CELL, STEP, LEFT, TOP, gridH, W, svg };
}

export function makeCharts(React,displayCost,displayTokens=formatTokens) {
  var h = React.createElement;
  var FONT = 'inherit';
  var WEEKDAYS_ZH = ['周一', '周二', '周三', '周四', '周五', '周六', '周日'];
  var WEEKDAYS_EN = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  var MONTHS_ZH = ['1月', '2月', '3月', '4月', '5月', '6月', '7月', '8月', '9月', '10月', '11月', '12月'];
  var MONTHS_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  // ---------- shared helpers ----------

  function pad2(n) { return n < 10 ? '0' + n : '' + n; }

  function fmtDay(d) {
    return d.getUTCFullYear() + '-' + pad2(d.getUTCMonth() + 1) + '-' + pad2(d.getUTCDate());
  }

  function parseDay(s) {
    if (typeof s !== 'string') return null;
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s.slice(0, 10));
    if (!m) return null;
    var y = +m[1], mo = +m[2], da = +m[3];
    if (mo < 1 || mo > 12 || da < 1 || da > 31) return null;
    var d = new Date(Date.UTC(y, mo - 1, da));
    if (d.getUTCFullYear() !== y || d.getUTCMonth() !== mo - 1 || d.getUTCDate() !== da) return null;
    return d;
  }

  function normDays(days, metric) {
    var map = Object.create(null);
    var list = Array.isArray(days) ? days : [];
    for (var i = 0; i < list.length; i++) {
      var r = list[i];
      if (!r || typeof r !== 'object') continue;
      var ds = typeof r.date === 'string' ? r.date.slice(0, 10) : (r.date instanceof Date ? fmtDay(r.date) : null);
      if (!ds || !parseDay(ds)) continue;
      var raw = r[metric];
      var n = Number(raw);
      if (!isFinite(n) || n < 0) n = 0;
      var cur = map[ds];
      if (cur) { cur.v += n; cur.tokens += num(r.tokens); cur.cost += num(r.cost); cur.requests += num(r.requests); }
      else map[ds] = { date: ds, v: n, tokens: num(r.tokens), cost: num(r.cost), requests: num(r.requests) };
    }
    return map;
  }

  function num(x) { var n = Number(x); return isFinite(n) && n > 0 ? n : 0; }

  function fmtInt(n) {
    try { return Math.round(n).toLocaleString('en-US'); } catch (e) { return String(Math.round(n)); }
  }

  function fmtValue(v, metric, zh, compact) {
    if (!isFinite(v) || v < 0) v = 0;
    if (metric === 'cost') {
      if(displayCost)return displayCost(v,compact);
      if (compact) {
        if (v >= 10000) return '¥' + (v / 10000).toFixed(v >= 100000 ? 0 : 1) + (zh ? '万' : 'w');
        if (v >= 100) return '¥' + Math.round(v);
        if (v >= 10) return '¥' + v.toFixed(1).replace(/\.0$/, '');
        if (v === 0) return '¥0';
        return '¥' + v.toFixed(2);
      }
      return '¥' + v.toFixed(2);
    }
    return metric === 'requests' ? fmtInt(v) : displayTokens(v);
  }


  function metricLabel(metric, zh) {
    if (metric === 'requests') return zh ? '请求数' : 'Requests';
    if (metric === 'cost') return zh ? '费用' : 'Cost';
    return zh ? 'Token' : 'Tokens';
  }

  // ---------- Heatmap ----------

  function Heatmap(props) {
    props = props || {};
    var days = props.days;
    var metric = ['cost', 'requests'].includes(props.metric) ? props.metric : 'tokens';
    var year = Number(props.year) || (new Date()).getUTCFullYear();
    var zh = !!props.zh;
    var label = metricLabel(metric, zh);
    function describe(info) {
      return info.date + ' · ' + (info.has ? label + ' ' + fmtValue(info.v, metric, zh, false) : (zh ? '无数据' : 'no data'));
    }
    var onDay = typeof props.onDay === 'function' ? props.onDay : null;
    var daysMap = normDays(days, metric);
    var today = props.today || fmtDay(new Date());

    var { start, yearDay, totalDays, weeks, CELL, STEP, LEFT, TOP, gridH, W, svg } = activityGrid(year);

    var vals = [];
    var totalVal = 0;
    for (var di = 0; di < totalDays; di++) {
      var dd = new Date(Date.UTC(year, 0, 1 + di));
      var key = fmtDay(dd);
      var rec = daysMap[key];
      var v = rec ? rec.v : 0;
      vals.push({ date: key, v: v, has: !!rec });
      totalVal += v;
    }
    var levels = activityLevels(vals.map(info => info.v));

    var heatFills = [
      'var(--ui-soft)',
      'color-mix(in srgb, var(--ui-accent) 22%, var(--ui-bg))',
      'color-mix(in srgb, var(--ui-accent) 40%, var(--ui-bg))',
      'color-mix(in srgb, var(--ui-accent) 62%, var(--ui-bg))',
      'color-mix(in srgb, var(--ui-accent) 88%, var(--ui-bg))',
    ];

    var monthLabels = [];
    var lastCol = -10;
    for (var mi = 0; mi < 12; mi++) {
      var first = new Date(Date.UTC(year, mi, 1));
      var off = Math.round((first - start) / 86400000);
      var col = Math.floor((yearDay + off) / 7);
      if (col - lastCol < 2) continue;
      monthLabels.push({ col: col, text: zh ? MONTHS_ZH[mi] : MONTHS_EN[mi] });
      lastCol = col;
    }

    // Week labels below the grid, sparse (every ~4 weeks) and never past the edge.
    var weekLabels = [];
    var stepW = weeks > 40 ? 6 : 4;
    for (var wi = 0; wi < weeks; wi += stepW) {
      var wx = LEFT + wi * STEP;
      if (wx + 24 > W) break;
      var wdate = new Date(Date.UTC(year, 0, 1 + wi * 7 - yearDay));
      weekLabels.push({ col: wi, x: wx, text: (wdate.getUTCMonth() + 1) + '/' + wdate.getUTCDate() });
    }

    var [cursor, point] = React.useState(null);
    var dayFocus = vals[cursor];
    function chooseDay(event) {
      if (event.key === 'Enter' && dayFocus && onDay) { onDay(dayFocus.date); return; }
      var delta = {ArrowLeft:-1, ArrowRight:1, ArrowUp:-7, ArrowDown:7}[event.key];
      if (!delta) return;
      event.preventDefault();
      var i = cursor === null ? 0 : Math.max(0, Math.min(totalDays-1, cursor + delta));
      point(i);
      event.currentTarget.querySelector('[data-date="'+vals[i].date+'"]')?.scrollIntoView({block:'nearest',inline:'nearest'});
    }
    var cells = [];
    for (var c = 0; c < totalDays; c++) {
      var info = vals[c];
      var cl = Math.floor((yearDay + c) / 7);
      var row = (yearDay + c) % 7;
      var lv = levels[c];
      var isToday = dayFocus ? cursor === c : info.date === today;
      cells.push(h('rect', {
        key: info.date, x: LEFT + cl * STEP, y: TOP + row * STEP, width: CELL, height: CELL, rx: 2.5, ry: 2.5,
        fill: heatFills[lv], className: 'uih-hm-cell', 'data-date': info.date, 'data-level': String(lv),
        style: { cursor: onDay ? 'pointer' : 'default' },
        onClick: onDay ? (function (ddate) { return function () { onDay(ddate); }; })(info.date) : undefined,
      }, [h('title', { key: 't' }, describe(info))]));
      if (isToday) {
        cells.push(h('rect', {
          key: 'today', x: LEFT + cl * STEP - 1, y: TOP + row * STEP - 1, width: CELL + 2, height: CELL + 2, rx: 3.5, ry: 3.5,
          fill: 'none', stroke: 'var(--ui-ink)', strokeWidth: 1, opacity: 0.7, pointerEvents: 'none',
        }));
      }
    }

    var muted = 'var(--ui-muted)';
    var ink = 'var(--ui-ink)';
    var kids = [];
    monthLabels.forEach(function (m, i2) {
      kids.push(h('text', { key: 'ml' + i2, x: LEFT + m.col * STEP, y: 12, fontSize: 10, fill: muted, fontFamily: FONT }, m.text));
    });
    [0, 2, 4].forEach(function (rr) {
      kids.push(h('text', {
        key: 'dl' + rr, x: LEFT - 5, y: TOP + rr * STEP + CELL - 2, textAnchor: 'end',
        fontSize: 9, fill: muted, fontFamily: FONT,
      }, zh ? WEEKDAYS_ZH[rr].slice(1) : WEEKDAYS_EN[rr]));
    });
    weekLabels.forEach(function (wl, i3) {
      kids.push(h('text', { key: 'wl' + i3, x: wl.x, y: TOP + gridH + 12, fontSize: 9, fill: muted, fontFamily: FONT, opacity: 0.85 }, wl.text));
    });
    kids.push(h('g', { key: 'cells' }, cells));

    var hasData = vals.some(info => info.has);
    var legendSquares = [];
    for (var li = 0; li <= 4; li++) {
      legendSquares.push(h('rect', { key: 'lg' + li, x: li * (CELL + 2), y: 0, width: CELL, height: CELL, rx: 2.5, ry: 2.5, fill: heatFills[li] }));
    }
    var lw = 5 * (CELL + 2) - 2;

    var out = [
      h('div', {
        key: 'scroll', className: 'uih-hm-scroll',
        style: { overflowX: 'auto', overflowY: 'hidden', WebkitOverflowScrolling: 'touch', paddingBottom: 2, maxWidth: '100%' },
      }, [
        h('svg', {
          ...svg, key: 'svg', role: 'img',
          tabIndex: 0, onKeyDown: chooseDay, onBlur: function () { point(null); },
          'aria-label': (zh ? '年度活动热力图 ' : 'Yearly activity heatmap ') + year + ' · ' + label,
        }, kids),
      ]),
      h('div', {
        key: 'legend', className: 'uih-hm-legend',
        style: { display: 'flex', alignItems: 'center', gap: 8, marginTop: 8, fontSize: 11, color: muted, flexWrap: 'wrap' },
      }, [
        dayFocus ? h('span', { key: 'focus', 'aria-live': 'polite' }, describe(dayFocus)) : null,
        h('span', { key: 'less', style: { whiteSpace: 'nowrap' } }, zh ? '少' : 'Less'),
        h('svg', { key: 'sq', width: lw, height: CELL, viewBox: '0 0 ' + lw + ' ' + CELL, style: { display: 'block' } }, legendSquares),
        h('span', { key: 'more', style: { whiteSpace: 'nowrap' } }, zh ? '多' : 'More'),
        hasData ? h('span', { key: 'total', style: { marginLeft: 'auto', whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' } }, (zh ? '全年' + label + '合计 ' : 'Total ' + label + ' ') + fmtValue(totalVal, metric, zh, false)) : null,
      ]),
    ];
    if (!hasData) {
      out.push(h('div', { key: 'empty', className: 'uih-hm-empty', style: { color: muted, fontSize: 12, marginTop: 4 } }, zh ? '这一年暂无数据' : 'No data for this year'));
    }
    return h('div', { className: 'uih-heatmap', 'data-chart': 'heatmap', style: { fontFamily: FONT, color: ink, maxWidth: '100%' } }, out);
  }

  return { Heatmap, formatTokens };
}
