// Generated with npm run build. Edit dashboard.js, charts.js, trend.js, habit-view.js, strings.json and style.css.
window.__ModuleLoader__.load({id:'dsh-usage-prism',factory(require){
const React=require('react'), css=".usi { --ui-ink:var(--dsw-alias-label-primary); --ui-muted:var(--dsw-alias-label-secondary); --ui-border:var(--dsw-alias-border-l2); --ui-bg:var(--dsw-alias-bg-base); --ui-soft:color-mix(in srgb,var(--ui-ink) 6%,transparent); --ui-accent:color-mix(in srgb,var(--dsw-alias-state-success-primary) 68%,var(--dsw-alias-brand-primary)); color:var(--ui-ink); font:inherit; font-variant-numeric:tabular-nums; }\n.usi *, .usi {box-sizing:border-box}\n.usi.page {flex:1;min-height:0;overflow:auto;background:var(--ui-bg);font-size:14px;container-type:inline-size}\n.usi main {max-width:1160px;margin:auto;padding:28px clamp(12px,4%,46px) 60px}\n.usi h1,.usi h2 {font-size:21px;letter-spacing:-.025em;margin:0;font-weight:650}.usi h2{font-size:16px}\n.usi .row,.usi nav,.usi header,.usi .strip {display:flex;flex-wrap:wrap;align-items:center;gap:8px}.usi header{justify-content:space-between;gap:12px}\n.usi nav {border-bottom:1px solid var(--ui-border);padding:18px 0 12px;gap:4px;margin-bottom:16px}\n.usi .scope-picks{min-width:0;max-width:100%;gap:6px}.usi .scope-picks select{min-width:0;max-width:min(100%,240px);text-overflow:ellipsis;cursor:pointer}.usi .scope-picks button{min-width:32px;padding:4px 8px}\n.usi button,.usi input,.usi select,.usi.badge {font:inherit;color:inherit;background:transparent;border:1px solid transparent;border-radius:8px;min-height:32px;padding:5px 10px}\n.usi button,.usi.badge {cursor:pointer;transition:background .15s}.usi button:hover,.usi.badge:hover,.usi button[aria-pressed=true]{background:var(--ui-soft)}\n.usi button[aria-pressed=true]{font-weight:650;box-shadow:inset 0 -2px var(--ui-accent)}.usi button:disabled{cursor:default;opacity:.55}\n.usi input,.usi select,.usi .border {border-color:var(--ui-border);max-width:100%;background:var(--ui-bg)}.usi :focus-visible,.usi:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px}\n.usi .muted,.usi small,.usi label,.usi th {color:var(--ui-muted);font-size:12px;font-weight:450;line-height:1.6}\n.usi .metric,.usi section {border:1px solid var(--ui-border);border-radius:16px;padding:18px;min-width:0}.usi section {margin-top:18px}\n.usi .strip {gap:10px;margin-top:16px;display:grid;grid-template-columns:repeat(auto-fit,minmax(148px,1fr))}\n.usi .metric b{display:block;margin:6px 0 0;font-size:clamp(18px,2.1cqw,25px);font-weight:600;letter-spacing:-.03em;overflow-wrap:anywhere}\n.usi .metric:first-child {background:color-mix(in srgb,var(--ui-accent) 8%,transparent);border-color:color-mix(in srgb,var(--ui-accent) 30%,transparent)}\n.usi .notice {margin-top:12px;border-left:3px solid var(--ui-accent);background:var(--ui-soft);padding:8px 12px;overflow-wrap:anywhere;border-radius:4px}\n.usi .scroll {overflow:auto;margin-top:12px}.usi table{border-collapse:collapse;white-space:nowrap;font-size:13px;width:100%}\n.usi th,.usi td{text-align:right;padding:11px 10px;border-bottom:1px solid var(--ui-border)}.usi th:first-child,.usi td:first-child{text-align:left;position:sticky;left:0;background:var(--ui-bg);max-width:clamp(135px,26cqw,310px);overflow:hidden;text-overflow:ellipsis}\n.usi th:has(.sort-head){padding:4px 6px}.usi .sort-head{display:inline-flex;align-items:center;gap:4px;padding:5px 3px;font-variant-numeric:tabular-nums}.usi .sort-head span{width:1em;opacity:.55;text-align:center}.usi th[aria-sort] .sort-head{color:var(--ui-ink);font-weight:600}.usi th[aria-sort] .sort-head span,.usi .sort-head:hover span{opacity:1;color:var(--dsw-alias-state-business-primary)}\n.usi .cut{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;display:block;max-width:100%;text-align:left}.usi td small{display:block}\n.usi .price-grid{max-height:clamp(300px,62vh,780px);scroll-padding-top:46px;scroll-padding-left:clamp(140px,23cqw,260px)}\n.usi .price-grid table{border-collapse:separate;border-spacing:0}.usi .price-grid td,.usi .price-grid th{padding:5px 6px}\n.usi .price-grid th{position:sticky;top:0;background:var(--ui-bg);z-index:2}.usi .price-grid th:first-child{z-index:3}\n.usi .price-grid td:first-child{z-index:1;min-width:clamp(140px,23cqw,260px);white-space:normal;overflow-wrap:anywhere;font-weight:500}\n.usi .price-grid input{width:clamp(84px,8.5cqw,110px);padding:5px 6px;text-align:right;font-variant-numeric:tabular-nums;border-color:transparent;border-radius:5px;appearance:textfield}\n.usi .price-grid input::-webkit-inner-spin-button,.usi .price-grid input::-webkit-outer-spin-button{appearance:none;margin:0}\n.usi .price-grid td:first-child input{width:100%;text-align:left}.usi .price-grid input:hover,.usi .price-grid input:focus,.usi .price-grid input:placeholder-shown{border-color:var(--ui-border)}\n.usi .price-grid tr:hover td:not(:first-child),.usi .price-grid tr:focus-within td:not(:first-child){background:var(--ui-soft)}.usi .price-grid td:last-child small{max-width:130px;white-space:normal;overflow-wrap:anywhere}\n.usi .price-grid button:disabled{border-color:transparent}.usi .price-grid form{margin:0}\n.usi.badge {display:flex;align-items:center;justify-content:center;width:100%;gap:7px;font-size:12px;white-space:nowrap;min-width:0;padding:6px 4px}.usi.badge b{overflow:hidden;text-overflow:ellipsis}.usi.badge svg{color:var(--ui-accent);flex:none}\n.usi .uih-hm-cell:hover {stroke:var(--ui-ink)}.usi progress{accent-color:var(--ui-accent);height:6px;max-width:100%}\n@container (max-width:620px){.usi section,.usi .metric{padding:12px}.usi .strip{grid-template-columns:repeat(2,minmax(0,1fr))}.usi button{padding:5px 7px}.usi main{padding-top:14px}.usi h1{font-size:19px}}\n.usi .facts{margin:16px 0 24px}.usi .facts b{font-size:17px;overflow-wrap:anywhere}\n.usi .hours{display:grid;grid-template-columns:repeat(24,minmax(0,1fr));gap:clamp(2px,.5cqw,6px);height:144px;margin:12px 0 32px;border-bottom:1px solid var(--ui-border)}\n.usi .hours>button{min-width:0;border:0;padding:0;position:relative;display:flex;align-items:flex-end;border-radius:4px 4px 0 0}.usi .hours>button:focus-visible{outline:2px solid var(--ui-accent)}\n.usi .hours i{width:100%;background:var(--ui-accent);opacity:.45;border-radius:4px 4px 0 0}.usi .hours .golden i,.usi .hours>button:hover i,.usi .hours>button:focus i{opacity:1}.usi .hours .golden{background:var(--ui-soft)}\n.usi .hours small{position:absolute;top:100%;left:0;padding-top:4px}\n.usi details{border-top:1px solid var(--ui-border);padding:12px 0}.usi summary{cursor:pointer;font-weight:600}.usi summary span{float:right;font-weight:450}.usi details header{padding:8px 0 0 18px;overflow-wrap:anywhere}\n@container (max-width:620px){.usi summary span{float:none;display:block;margin:4px 0 0 16px;font-size:13px}.usi .facts .metric{padding:10px}.usi .facts b{font-size:15px}}\n.usi .habit-view{font-variant-numeric:tabular-nums}.usi .habit-pick{gap:2px;font-size:13px}\n.usi .week-grid{display:grid;grid-template-columns:36px repeat(24,minmax(0,1fr));gap:clamp(3px,.45cqw,6px);align-items:center;min-width:636px;padding:4px;text-align:center}\n.usi .week-grid button{border:0;min-height:0;height:clamp(22px,2.6cqw,31px);padding:0;border-radius:4px}.usi .week-grid .no-slot{border:1px dashed var(--ui-border)}\n.usi .habit-view .level-0{background:var(--ui-soft)}\n.usi .habit-view .level-1{background:color-mix(in srgb,var(--ui-accent) 22%,var(--ui-bg))}\n.usi .habit-view .level-2{background:color-mix(in srgb,var(--ui-accent) 40%,var(--ui-bg))}\n.usi .habit-view .level-3{background:color-mix(in srgb,var(--ui-accent) 62%,var(--ui-bg))}\n.usi .habit-view .level-4{background:color-mix(in srgb,var(--ui-accent) 88%,var(--ui-bg))}\n.usi .habit-view .picked{outline:1px solid var(--ui-ink);outline-offset:1px}.usi .heat-caption{justify-content:space-between;margin-top:8px}\n.usi .heat-caption i,.usi .team-head i,.usi .share-legend i{display:inline-block;width:11px;height:11px;border-radius:3px;margin:0 3px;vertical-align:middle}\n.usi .habit-stats,.usi .record-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(135px,100%),1fr));gap:12px;margin-top:14px}.usi .habit-stats b,.usi .record-grid b{display:block;font-size:17px;font-weight:600;margin:4px 0}\n.usi .team-head{margin:14px 0;font-size:13px}.usi .team-head .row{overflow-wrap:anywhere;min-width:0}.usi .team-row{display:grid;grid-template-columns:104px 148px 1fr 148px;gap:10px;align-items:center;font-size:13px;margin-top:10px}.usi .team-row span:last-child{text-align:right}\n.usi .team-track{display:flex;overflow:hidden;border-radius:4px;height:13px;background:var(--ui-soft)}.usi .share-plot{display:flex;gap:3px;min-width:max-content;padding:4px;height:150px}\n.usi .share-plot button{flex:1;display:flex;flex-direction:column-reverse;background:var(--ui-soft);min-width:11px;border:0;padding:0;border-radius:4px;overflow:hidden}.usi .share-plot i{width:100%}.usi .habit-view strong{font-size:13px}.usi .share-legend{margin-top:10px;overflow-wrap:anywhere}\n.usi .record-grid{grid-template-columns:repeat(auto-fit,minmax(min(206px,100%),1fr))}.usi .record-grid button{text-align:left;padding:12px;min-width:0}.usi .record-grid span{display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden;overflow-wrap:anywhere;white-space:normal;font-size:12px}\n@container (max-width:680px){.usi .team-row{grid-template-columns:1fr 1fr;font-size:12px;gap:4px}.usi .team-row small,.usi .team-track{grid-column:1/-1}.usi .team-track{grid-row:3;height:8px}.usi .habit-stats{grid-template-columns:repeat(2,minmax(0,1fr))}}\n.usi .combo,.usi .habit-view {\n  --plot-input:color-mix(in srgb,var(--dsw-alias-state-done-primary) 74%,var(--dsw-alias-state-business-primary));\n  --plot-teal:color-mix(in srgb,var(--dsw-alias-state-success-primary) 57%,var(--dsw-alias-chart-messages));\n  --plot-output:color-mix(in srgb,var(--plot-teal) 75%,var(--ui-ink));\n  --plot-cacheRead:color-mix(in srgb,var(--dsw-alias-chart-messages) 58%,var(--ui-muted));\n  --plot-rose:color-mix(in srgb,var(--dsw-alias-chart-tools) 48%,var(--dsw-alias-state-error-primary));\n  --plot-cacheWrite:color-mix(in srgb,var(--plot-rose) 86%,var(--ui-ink));\n  --plot-requests:var(--plot-cacheRead);\n  --plot-amber:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 62%,var(--dsw-alias-state-error-primary));\n  --plot-line:color-mix(in srgb,var(--plot-amber) 86%,var(--ui-ink));\n  --plot-line-label:color-mix(in srgb,var(--plot-amber) 66%,var(--ui-ink));\n  --plot-highlight:color-mix(in srgb,var(--plot-line) 8%,var(--ui-bg));\n}\n.usi .combo .axis-picks{gap:12px}.usi .axis-picks label{display:flex;gap:6px;align-items:center}.usi .axis-picks select{font-size:13px;font-weight:500;padding:4px 6px;color:var(--ui-ink);cursor:pointer}\n.usi .legend{margin:12px 0 4px;font-size:12px}.usi .legend .row{gap:4px}.usi .legend button{min-height:28px;user-select:none;padding:3px 7px}.usi .legend button[aria-pressed=true]{background:none;box-shadow:none;font-weight:500}.usi .legend button[aria-pressed=false]{text-decoration:line-through;color:var(--ui-muted)}.usi .legend button[aria-pressed=false] i{opacity:.25}.usi .legend button:hover{background:var(--ui-soft)}.usi .legend button{touch-action:manipulation}\n.usi .combo i{display:inline-block;vertical-align:middle;width:10px;height:10px;margin-right:6px;border-radius:3px}.usi .line-key{margin-left:8px;color:var(--plot-line-label);font-weight:500}.usi .line-key i{width:18px;height:2px;position:relative;background:var(--plot-line)}.usi .line-key i:after{content:\"\";position:absolute;left:6px;top:-2px;width:6px;height:6px;border-radius:50%;background:inherit}\n.usi .trend-frame{position:relative;min-width:0}.usi .trend-frame svg{display:block;cursor:crosshair;overflow:visible}.usi .trend-tip{position:absolute;top:50%;transform:translateY(-50%);z-index:3;border:1px solid var(--ui-border);background:var(--ui-bg);border-radius:12px;box-shadow:0 8px 24px var(--ui-soft);padding:12px;pointer-events:none;max-width:100%;font-size:12px}\n.usi .tip-numbers{display:grid;grid-template-columns:1fr auto auto;gap:5px 10px;margin-top:8px;align-items:baseline}.usi .tip-numbers>*{text-align:right}.usi .tip-numbers>:nth-child(-n+3){font-weight:650}.usi .tip-numbers span:first-child,.usi .tip-numbers span:has(+b){text-align:left;color:var(--ui-muted)}.usi .tip-numbers b{font-weight:500}.usi .tip-numbers .span-two{grid-column:2/4}.usi .trend-help{display:block;margin-top:6px}\n.usi .tip-actions{display:flex;justify-content:space-between;margin-top:6px}.usi .tip-actions button{pointer-events:auto;min-width:32px;background:var(--ui-soft)}\n@container (max-width:620px){.usi .combo .axis-picks{gap:6px}.usi .axis-picks label{flex-direction:column;align-items:start;gap:2px}.usi .axis-picks select{font-size:12px;padding:3px}.usi .legend button{padding:3px 4px}.usi .combo i{margin-right:4px}.usi .trend-tip{font-size:11px;padding:8px}}\n.usi .trend-wait{display:flex;align-items:center;justify-content:center;gap:8px;color:var(--ui-muted)}\n.usi .report-pending{position:absolute;z-index:3;right:4%;background:var(--ui-bg);border-radius:8px;padding:4px 8px}.usi [aria-busy=true]{pointer-events:none}\n.usi .sync-status{min-height:30px;padding-top:6px;color:var(--ui-muted);font-size:12px}.usi .sync-status progress{width:min(120px,25%)}\n.usi .axis-picks button{font-size:13px}.usi .running-value{display:flex;justify-content:space-between;gap:6px;color:var(--plot-line-label);background:var(--plot-highlight);padding:5px 8px;border-radius:6px;margin-top:6px;font-weight:600;font-variant-numeric:tabular-nums}\n", strings={
  "zh": {
    "title": "用量棱镜",
    "today": "今日",
    "week": "近 7 天",
    "month": "近 30 天",
    "year": "今年",
    "allTime": "全部日期",
    "custom": "自定义",
    "from": "开始日期",
    "to": "结束日期",
    "overview": "概览",
    "models": "模型",
    "workspaces": "工作区",
    "sessions": "会话",
    "kinds": "调用类型",
    "prices": "定价",
    "close": "返回对话",
    "activity": "年度活跃度",
    "trend": "用量趋势",
    "cost": "预估费用",
    "tokens": "Token 总量",
    "requests": "请求数",
    "hit": "缓存命中率",
    "speed": "生成速度",
    "input": "未缓存输入",
    "cacheRead": "缓存读取",
    "cacheWrite": "缓存写入",
    "output": "输出",
    "peak": "高峰倍率",
    "request": "普通请求",
    "compaction": "上下文压缩",
    "aux": "其他辅助",
    "unpriced": "以下模型未定价，未计入费用：",
    "todayUsage": "今日用量",
    "syncing": "正在同步",
    "more": "加载更多",
    "failed": "无法读取用量，请重试",
    "retry": "刷新",
    "empty": "所选时段没有记录",
    "unknown": "未关联",
    "missing": "条请求未计价",
    "partial": "部分会话同步失败",
    "loading": "正在读取…",
    "rule": "单价为人民币 / 百万 Token。点击数字编辑，按行保存后重算历史费用。高峰倍率仅用于北京时间周一至周五 9–12、14–18 点，排除内置的 2026–2027 节假日；填 1 即关闭。",
    "save": "保存",
    "saving": "保存中…",
    "actions": "操作",
    "cancel": "取消新增",
    "duplicatePrice": "模型已在表中，请编辑对应行",
    "saved": "已保存，费用已重算",
    "saveError": "未能保存，请检查模型名和单价",
    "newModel": "新增模型",
    "model": "模型名称",
    "find": "筛选当前列表",
    "noMatch": "没有匹配的记录",
    "allProviders": "全部供应商",
    "allModels": "全部模型",
    "clearRoute": "清除模型和供应商筛选",
    "invalid": "日期范围无效",
    "tz": "北京时间 · API 估价",
    "child": "子会话",
    "autoTitle": "自动标题",
    "detail": "命中率按读取量占全部输入计算；生成速度仅统计有首个 Token 和完成时间的请求。",
    "start": "开始同步",
    "back": "清除筛选",
    "language": "zh",
    "chartHelp": "点击下钻，或用 ← → 选择、回车查看。",
    "reset": "重置日期",
    "badgeHint": "点击打开用量棱镜",
    "emptyPrice": "模型未定价",
    "all": "全部会话",
    "root": "主会话",
    "children": "子会话",
    "drill": "筛选会话",
    "sessionScope": "会话范围",
    "providers": "供应商",
    "missingProvider": "缺失供应商",
    "habits": "使用习惯",
    "streak": "连续活跃 · 全局",
    "days": "天",
    "golden": "黄金时段",
    "weekday": "工作日占比",
    "weekend": "周末占比",
    "agents": "子代理占比",
    "favorite": "主力模型",
    "completed": "已完成请求",
    "hourly": "24 小时请求分布",
    "peakUsage": "峰时请求 / 有峰谷价的请求",
    "offPeak": "错峰占比",
    "habitNote": "按北京时间统计已完成的对话和压缩请求，排除失败重试及辅助调用。连续活跃按全局计算，今天尚未使用时从昨天往前数；其余指标随筛选变化。",
    "weeklyMap": "每周作息",
    "weeklyNote": "同一星期几按日均用量着色，包含零用量日。虚线表示无数据。悬停、轻触或用方向键查看。",
    "weekdayNames": "周一|周二|周三|周四|周五|周六|周日",
    "outsideWeek": "选区不含这一天",
    "perDay": "日均",
    "sumWeek": "合计",
    "low": "少",
    "high": "多",
    "rhythm": "活跃节奏",
    "rhythmNote": "按选区自然日计算，含未结束的今天",
    "daysUsed": "活跃天数 / 选区天数",
    "dailyMean": "日均请求",
    "dailyMedian": "单日请求中位数",
    "weekdayMean": "工作日日均请求",
    "weekendMean": "周末日均请求",
    "nightShare": "凌晨占比 · 0–6 时",
    "teamStats": "AI 协作画像",
    "mainSide": "非子代理",
    "agentSide": "子代理",
    "teamNote": "按子代理标记区分，普通分支计入非子代理。两侧列出各自主力模型。",
    "evolution": "模型偏好变化",
    "otherModels": "其他",
    "records": "选区纪录",
    "recordNote": "点击查看对应日期、小时或会话的完整用量。10 分钟按整点起算，活跃会话数不等于并发数。",
    "busyDay": "单日请求最多",
    "costDay": "单日费用最高",
    "busyHour": "单小时请求最多",
    "longest": "最长连续活跃",
    "peakSessions": "10 分钟活跃会话最多",
    "tokenSession": "会话 Token 最多",
    "costSession": "会话费用最高",
    "overhead": "运行开销",
    "overheadNote": "辅助模型调用已包含在总用量中。展开类别查看模型明细，普通对话和压缩见下方调用类型。",
    "calls": "次",
    "auto-review": "自动审查",
    "timeline-report": "时间线报告",
    "translation": "推理翻译",
    "search": "联网搜索模型",
    "webTools": "联网工具",
    "web_search": "联网搜索",
    "web_fetch": "网页抓取",
    "errors": "失败",
    "webNote": "仅统计有结果的工具调用，不额外计入模型请求数和费用。",
    "bars": "左轴 · 柱",
    "line": "右轴 · 线",
    "grain": "粒度",
    "auto": "自动",
    "hour": "按小时",
    "day": "按日",
    "off": "关闭",
    "restoreAll": "恢复全部",
    "legendHelp": "单击图例隐藏，双击独看或恢复",
    "noSeries": "当前时段无可用的折线数据",
    "inspectRange": "查看这一时段",
    "cumulative": "累计",
    "cumulativeHelp": "折线从选区起点累计，命中率和速度按累计数据计算。柱状图仍显示当期值。",
    "dense": "数据点密集，暂时隐藏柱状图",
    "barAsLine": "暂用柱指标绘制折线",
    "wholeDay": "返回全天",
    "byWeek": "按周",
    "byMonth": "按月",
    "webDaily": "联网工具次数仅在全天及以上范围可用。",
    "incompleteCost": "* 仅含已定价请求",
    "closeTip": "关闭明细",
    "touchHelp": "轻触查看明细，再次轻触下钻。"
  },
  "en": {
    "title": "Usage Prism",
    "today": "Today",
    "week": "7 days",
    "month": "30 days",
    "year": "This year",
    "allTime": "All time",
    "custom": "Custom",
    "from": "From",
    "to": "To",
    "overview": "Overview",
    "models": "Models",
    "workspaces": "Workspaces",
    "sessions": "Sessions",
    "kinds": "Call type",
    "prices": "Prices",
    "close": "Back to chat",
    "activity": "Annual activity",
    "trend": "Trend",
    "cost": "Est. cost",
    "tokens": "Tokens",
    "requests": "Requests",
    "hit": "Cache hit",
    "speed": "Generation",
    "input": "Input",
    "cacheRead": "Cache read",
    "cacheWrite": "Cache write",
    "output": "Output",
    "peak": "Peak rate",
    "request": "Requests",
    "compaction": "Compaction",
    "aux": "Other auxiliary",
    "unpriced": "Unpriced; excluded from estimates: ",
    "todayUsage": "Today",
    "syncing": "Syncing",
    "more": "Show more",
    "failed": "Could not load usage. Please retry.",
    "retry": "Refresh",
    "empty": "No records for this period",
    "unknown": "Unlinked",
    "missing": " unpriced requests",
    "partial": "Some sessions could not be synced",
    "loading": "Loading…",
    "rule": "CNY per million tokens. Edit values directly and save each row to reprice history. Peak: weekdays 09–12 and 14–18 Beijing time, excluding bundled 2026–27 holidays. Use 1 to disable.",
    "save": "Save",
    "saving": "Saving…",
    "actions": "Actions",
    "cancel": "Cancel addition",
    "duplicatePrice": "Model already listed. Edit its row instead.",
    "saved": "Saved and recalculated",
    "saveError": "Could not save. Check the name and prices.",
    "newModel": "Add model",
    "model": "Model name",
    "find": "Filter list",
    "noMatch": "No matching records",
    "allProviders": "All providers",
    "allModels": "All models",
    "clearRoute": "Clear model and provider filters",
    "invalid": "Invalid date range",
    "tz": "Beijing time · API estimates",
    "child": "Child session",
    "autoTitle": "Auto title",
    "detail": "Hit rate is cache reads divided by total input. Speed uses only timed requests.",
    "start": "Scan started",
    "back": "Clear filter",
    "language": "en",
    "chartHelp": "Click to drill down, or use ← → and Enter.",
    "reset": "Reset dates",
    "badgeHint": "Open Usage Prism",
    "emptyPrice": "Unpriced",
    "all": "All sessions",
    "root": "Main sessions",
    "children": "Child sessions",
    "drill": "Filter sessions",
    "sessionScope": "Scope",
    "providers": "Providers",
    "missingProvider": "Unknown provider",
    "habits": "Habits",
    "streak": "Active streak · global",
    "days": "days",
    "golden": "Busiest 3 hours",
    "weekday": "Weekday share",
    "weekend": "Weekend share",
    "agents": "Subagent share",
    "favorite": "Top model",
    "completed": "Completed requests",
    "hourly": "Requests by hour",
    "peakUsage": "Peak / time-priced requests",
    "offPeak": "Off-peak share",
    "habitNote": "Completed chat and compaction requests only, Beijing time. The global streak ends today or yesterday. Other metrics follow the filters.",
    "weeklyMap": "Weekly activity",
    "weeklyNote": "Average per weekday, including days with no usage. Dashed cells have no data. Hover, tap or use arrow keys.",
    "weekdayNames": "Mon|Tue|Wed|Thu|Fri|Sat|Sun",
    "outsideWeek": "Weekday outside selection",
    "perDay": "Average",
    "sumWeek": "Total",
    "low": "Less",
    "high": "More",
    "rhythm": "Activity rhythm",
    "rhythmNote": "Calendar days in range, including today if selected",
    "daysUsed": "Active / total days",
    "dailyMean": "Mean per day",
    "dailyMedian": "Median per day",
    "weekdayMean": "Weekday mean",
    "weekendMean": "Weekend mean",
    "nightShare": "00–06 share",
    "teamStats": "AI collaboration",
    "mainSide": "Non-agents",
    "agentSide": "Subagents",
    "teamNote": "Ordinary forks count as non-agents. Each side shows its most-used model.",
    "evolution": "Model mix",
    "otherModels": "Others",
    "records": "Records in selection",
    "recordNote": "Open full usage for a day, hour or session. Fixed 10-minute windows count active sessions, not simultaneous runs.",
    "busyDay": "Busiest day",
    "costDay": "Costliest day",
    "busyHour": "Busiest hour",
    "longest": "Longest streak",
    "peakSessions": "Most sessions in 10 min",
    "tokenSession": "Largest session",
    "costSession": "Costliest session",
    "overhead": "Overhead",
    "overheadNote": "Auxiliary model calls are already included in totals. Expand for models. Conversation and compaction are listed under Call type.",
    "calls": "calls",
    "auto-review": "Auto review",
    "timeline-report": "Timeline report",
    "translation": "Reasoning translation",
    "search": "Search model",
    "webTools": "Web tools",
    "web_search": "Web search",
    "web_fetch": "Web fetch",
    "errors": "Failed",
    "webNote": "Settled tool calls only. No additional model requests or charges.",
    "bars": "Left · Bars",
    "line": "Right · Line",
    "grain": "Interval",
    "auto": "Auto",
    "hour": "Hourly",
    "day": "Daily",
    "off": "Off",
    "restoreAll": "Show all",
    "legendHelp": "Click a key to hide; double-click to isolate or restore",
    "noSeries": "No line data for this range",
    "inspectRange": "View this interval",
    "cumulative": "Cumulative",
    "cumulativeHelp": "Accumulate the line from the start of the range. Rates use running totals. Bars stay per interval.",
    "dense": "Dense range · Bars temporarily hidden",
    "barAsLine": "Showing bar metric as a line",
    "wholeDay": "Full day",
    "byWeek": "Weekly",
    "byMonth": "Monthly",
    "webDaily": "Web tools are counted for whole days only.",
    "incompleteCost": "* Priced requests only",
    "closeTip": "Close details",
    "touchHelp": "Tap for details, then tap again to drill down."
  }
}
;
// Vanilla-React charts for the usage dashboard.
// Pure ESM, zero dependencies, no DOM/network access. The build strips the
// "export " keywords and concatenates this file into client.js.
function formatTokens(n) {
  const units=['','K','M','B','T']
  let i=0
  while (i<units.length-1 && Math.round(n*100)>=100000) { n/=1000; i++ }
  return Number(n.toFixed(2))+units[i]
}

// Rank only positive days in this year. Assign tied values the midpoint of their rank span.
function activityLevels(values) {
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

function activityGrid(year) {
  const start = new Date(year, 0, 1);
  const yearDay = (start.getDay() + 6) % 7; // Monday = 0
  const totalDays = Math.round((new Date(year + 1, 0, 1) - start) / 86400000);
  const weeks = Math.ceil((yearDay + totalDays) / 7);
  const CELL = 12, GAP = 3, STEP = CELL + GAP, LEFT = 28, TOP = 20;
  const gridH = 7 * STEP - GAP;
  const W = LEFT + weeks * STEP - GAP + 2, H = TOP + gridH + 17;
  // Scale both axes together; keep the original cell size as the touch/scroll minimum.
  const svg = { viewBox: '0 0 ' + W + ' ' + H, style: { display: 'block', width: '100%', minWidth: W, height: 'auto' } };
  return { start, yearDay, totalDays, weeks, CELL, STEP, LEFT, TOP, gridH, W, svg };
}

function makeCharts(React) {
  var h = React.createElement;
  var FONT = 'inherit';
  var WEEKDAYS_ZH = ['周一', '周二', '周三', '周四', '周五', '周六', '周日'];
  var WEEKDAYS_EN = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  var MONTHS_ZH = ['1月', '2月', '3月', '4月', '5月', '6月', '7月', '8月', '9月', '10月', '11月', '12月'];
  var MONTHS_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  // ---------- shared helpers ----------

  function pad2(n) { return n < 10 ? '0' + n : '' + n; }

  function fmtDay(d) {
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
  }

  function parseDay(s) {
    if (typeof s !== 'string') return null;
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s.slice(0, 10));
    if (!m) return null;
    var y = +m[1], mo = +m[2], da = +m[3];
    if (mo < 1 || mo > 12 || da < 1 || da > 31) return null;
    var d = new Date(y, mo - 1, da);
    if (d.getFullYear() !== y || d.getMonth() !== mo - 1 || d.getDate() !== da) return null;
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
      if (compact) {
        if (v >= 10000) return '¥' + (v / 10000).toFixed(v >= 100000 ? 0 : 1) + (zh ? '万' : 'w');
        if (v >= 100) return '¥' + Math.round(v);
        if (v >= 10) return '¥' + v.toFixed(1).replace(/\.0$/, '');
        if (v === 0) return '¥0';
        return '¥' + v.toFixed(2);
      }
      return '¥' + v.toFixed(2);
    }
    return metric === 'requests' ? fmtInt(v) : formatTokens(v);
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
    var year = Number(props.year) || (new Date()).getFullYear();
    var zh = !!props.zh;
    var label = metricLabel(metric, zh);
    function describe(info) {
      return info.date + ' · ' + (info.has ? label + ' ' + fmtValue(info.v, metric, zh, false) : (zh ? '无数据' : 'no data'));
    }
    var onDay = typeof props.onDay === 'function' ? props.onDay : null;
    var daysMap = normDays(days, metric);
    var today = new Date(Date.now() + 28800000).toISOString().slice(0, 10);

    var { start, yearDay, totalDays, weeks, CELL, STEP, LEFT, TOP, gridH, W, svg } = activityGrid(year);

    var vals = [];
    var totalVal = 0;
    for (var di = 0; di < totalDays; di++) {
      var dd = new Date(year, 0, 1 + di);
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
      var first = new Date(year, mi, 1);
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
      var wdate = new Date(year, 0, 1 + wi * 7 - yearDay);
      weekLabels.push({ col: wi, x: wx, text: (wdate.getMonth() + 1) + '/' + wdate.getDate() });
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

// Time keys here are civil Beijing dates supplied by the ledger. UTC arithmetic avoids browser DST.
const DAY=86400000, parts=['input','output','cacheRead','cacheWrite']
const barOptions=['tokens','cost','requests','off'], lineOptions=['cost','tokens','requests','hit','speed','off']
const grains=['auto','hour','day','week','month']
const preferenceKey='dsh-usage-prism:trend:v1'
const iso=ms=>new Date(ms).toISOString().slice(0,10)
const clock=n=>String(n).padStart(2,'0')+':00'

function trendSettings(raw) {
  const bars=barOptions.includes(raw?.bars)?raw.bars:'tokens'
  const line=lineOptions.includes(raw?.line) && raw.line!==bars ? raw.line : bars==='cost'?'tokens':'cost'
  const grain=grains.includes(raw?.grain)?raw.grain:'auto'
  const hidden=parts.filter(k=>Array.isArray(raw?.hidden)&&raw.hidden.includes(k))
  return {bars,line,grain,cumulative:raw?.cumulative===true,hidden:hidden.length===parts.length?[]:hidden}
}
function readTrend() {
  try { return trendSettings(JSON.parse(localStorage.getItem(preferenceKey))) } catch { return trendSettings() }
}
function updateTrend(current,key,value) {
  const next={...current,[key]:value}
  // Swap colliding metrics; ratios and speed can only live on the line.
  if (next.line===next.bars) {
    if (key==='bars') next.line=current.bars
    else next.bars=barOptions.includes(current.line)?current.line:(value==='off'?'tokens':'off')
  }
  return trendSettings(next)
}
function trendParts(buckets,selected) {
  const available=parts.filter(k=>buckets.some(b=>b[k]>0))
  const hidden=available.filter(k=>selected.includes(k))
  return {available,hidden:hidden.length===available.length?[]:hidden}
}
function legendHidden(hidden,key,solo,available=parts) {
  if (solo) return hidden.length===available.length-1 && !hidden.includes(key)?[]:available.filter(k=>k!==key)
  if (hidden.includes(key)) return hidden.filter(k=>k!==key)
  return hidden.length===available.length-1?[]:[...hidden,key]
}
function resolveGrain(from,to,choice) {
  if (choice!=='auto') return choice
  const span=(Date.parse(to)-Date.parse(from))/DAY+1
  return span===1?'hour':span<=31?'day':span<=112?'week':'month'
}

function trendWindow(rows,from,to,grain) {
  const first=Date.parse(from), end=Date.parse(to), hourly=grain==='hour'
  const buckets=[], byDate=new Map()
  if (hourly) {
    for(let ms=first;ms<=end;ms+=DAY) {
      const date=iso(ms)
      byDate.set(date,buckets.length)
      for(let hour=0;hour<24;hour++) buckets.push({from:date,to:date,hour})
    }
  } else {
    for(let ms=first;ms<=end;) {
      const d=new Date(ms)
      let last=ms
      if(grain==='week') last+=((7-d.getUTCDay())%7)*DAY
      if(grain==='month') last=Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,0)
      buckets.push({from:iso(ms),to:iso(Math.min(last,end))})
      ms=last+DAY
    }
  }
  for(const b of buckets) {
    Object.assign(b,{requests:0,tokens:0,cost:0,ms:0,generated:0,unpriced:0,costs:{}})
    for(const k of parts) {b[k]=0;b.costs[k]=0}
    if(!hourly) for(let d=Date.parse(b.from);d<=Date.parse(b.to);d+=DAY) byDate.set(iso(d),b)
  }
  for(const r of rows) {
    const index=byDate.get(r.date)
    const b=hourly?buckets[index+r.hour]:index
    if(!b) continue
    for(const k of ['requests','tokens','cost','ms','generated','unpriced',...parts]) b[k]+=r[k]??0
    for(const k of parts) b.costs[k]+=r.costs?.[k]??0
  }
  for(const b of buckets) {
    const input=b.input+b.cacheRead+b.cacheWrite
    b.hit=input?100*b.cacheRead/input:null
    b.speed=b.ms?1000*b.generated/b.ms:null
    b.title=hourly?b.from+' · '+clock(b.hour)+'–'+clock(b.hour+1):b.from===b.to?b.from:b.from+' – '+b.to
    b.label=hourly?clock(b.hour):grain==='month'?b.from.slice(0,7):b.from.slice(5).replace('-','/')
  }
  return {buckets}
}

// The display may hide bars, but resizing must never change the saved selection.
function trendAxes({bars,line,cumulative},count,width) {
  const pad=width<520?48:67
  const dense=bars!=='off' && width-pad-(line==='off'?8:pad)<count*5
  if(dense || (cumulative && line==='off')) return {bars:'off',line:line==='off'?bars:line,dense}
  return {bars,line,dense}
}

function trendSeries(buckets,{bars,line,hidden,cumulative}) {
  const keys=bars==='off'?[]:bars==='requests'?['requests']:parts.filter(k=>!hidden.includes(k))
  let sum=0,base=0,requests=0,unpriced=0
  const points=buckets.map(b=>{
    const values=bars==='cost'?b.costs:b
    const stack=keys.map(k=>values[k])
    let dot=line==='off'?null:b[line]
    if(cumulative && line!=='off') {
      if(line==='hit') {sum+=100*b.cacheRead;base+=b.input+b.cacheRead+b.cacheWrite}
      else if(line==='speed') {sum+=1000*b.generated;base+=b.ms}
      else {sum+=dot;base=1}
      dot=base?sum/base:null
    }
    if(line==='cost') {
      requests=(cumulative?requests:0)+b.requests
      unpriced=(cumulative?unpriced:0)+b.unpriced
      if(unpriced && unpriced===requests) dot=null
    }
    return {stack,height:stack.reduce((a,n)=>a+n,0),dot,...(unpriced?{partial:true}:{})}
  })
  function scale(key,values) {
    if(key==='hit') return 100
    const max=values.reduce((a,n)=>Math.max(a,n??0),0)
    if(!max) return key==='cost'?1:4
    const raw=max/4, base=10**Math.floor(Math.log10(raw))
    const step=base*([1,1.5,2,2.5,3,4,5,6,8,10].find(n=>n*base>=raw)??10)
    return 4*(key==='requests'?Math.ceil(step):step)
  }
  return {keys,points,left:scale(bars,points.map(p=>p.height)),right:scale(line,points.map(p=>p.dot))}
}

// Collapse subpixel runs only for drawing. Preserve extrema and gaps; interaction uses every bucket.
function linePath(points,x0,step,top,bottom,right) {
  let path=''
  const x=i=>x0+(i+0.5)*step
  const y=i=>bottom-(bottom-top)*points[i].dot/right
  const xy=(a,b)=>a.toFixed(2)+' '+b.toFixed(2)
  const run=[]
  // Monotone cubic Hermite: flatten extrema and bound each tangent by both adjacent slopes.
  const slope=(a,b)=>(y(b)-y(a))/(b-a)
  const tangent=(a,b)=>a*b<=0?0:2*a*b/(a+b)
  function flush() {
    if(!run.length) return
    path+=' M'+xy(x(run[0]),y(run[0]))
    if(run.length===1) path+='h0.01'
    let m=run.length>1?slope(run[0],run[1]):0
    for(let k=1;k<run.length;k++) {
      const a=run[k-1],b=run[k],d=slope(a,b)
      const next=k+1<run.length?tangent(d,slope(b,run[k+1])):d
      const span=(b-a)/3
      if(d===0 || run.length===2) path+=' L'+xy(x(b),y(b))
      else path+=' C'+xy(x(a)+span*step,y(a)+span*m)+' '+xy(x(b)-span*step,y(b)-span*next)+' '+xy(x(b),y(b))
      m=next
    }
    run.length=0
  }
  for(let i=0;i<points.length;) {
    if(points[i].dot==null) {flush();i++;continue}
    let end=i,low=i,high=i
    while(points[end+1]?.dot!=null && Math.floor(x(end+1))===Math.floor(x(i))) {
      end++
      if(points[end].dot<points[low].dot) low=end
      if(points[end].dot>points[high].dot) high=end
    }
    run.push(i)
    for(const j of [Math.min(low,high),Math.max(low,high)]) if(j>i && j<end) run.push(j)
    if(end>i) run.push(end)
    i=end+1
  }
  flush()
  return path
}

function trendIndex(fraction,count) {
  return Math.max(0,Math.min(count-1,Math.floor(fraction*count)))
}

// Anchor the overlay beside the selected bucket, never in document flow.
function trendTipPosition(x,width) {
  const size=Math.min(284,width), gap=16
  const left=x<=width/2?x+gap:x-gap-size
  return {left:Math.max(0,Math.min(left,width-size)),width:size}
}

function createTrend(React,short,useHours) {
  const {createElement:h,useState,useEffect,useRef,useMemo}=React
  const color=k=>'var(--plot-'+k+')'
  const num=n=>n.toLocaleString('en-US')
  const value=(k,v,axis=false)=>{
    if(v==null) return '—'
    if(k==='cost') return '¥'+(axis&&v>=1000?short(v):v>0&&v<0.01?Number(v.toPrecision(2)):v.toFixed(2))
    if(k==='speed') return (axis?Number(v.toFixed(2)):v.toFixed(1))+' t/s'
    if(k==='hit') return (axis?v:v.toFixed(1))+'%'
    return k==='requests'?(axis&&v>=10000?short(v):num(v)):short(v)
  }
  function Tooltip({b,t,available,position,onDrill,onClose,running}) {
    const money=v=>b.requests && b.unpriced===b.requests?'—':value('cost',v)+(b.unpriced?' *':'')
    return h('div',{className:'trend-tip',style:position,role:'status'},
      h('strong',null,b.title),
      running&&h('div',{className:'running-value'},h('span',null,running.label),h('b',null,running.amount)),
      h('div',{className:'tip-numbers'},
        ...['tokens',...available].map(k=>h(React.Fragment,{key:k},
          h('span',null,k!=='tokens'&&h('i',{style:{background:color(k)}}),t(k)),
          h('b',null,short(b[k])),h('span',null,money(k==='tokens'?b.cost:b.costs[k])))),
        ...['requests','hit','speed'].map(k=>h(React.Fragment,{key:k},h('span',null,t(k)),h('b',{className:'span-two'},value(k,b[k]))))),
      (b.unpriced>0 || running?.partial)&&h('small',null,t('incompleteCost')),
      onClose&&h('div',{className:'tip-actions'},
        h('button',{type:'button',onClick:onDrill},t('inspectRange')),
        h('button',{type:'button',onClick:onClose,'aria-label':t('closeTip')},'×')))
  }
  return function Trend({t,from,to,allTime,grain,choice,settings,setSettings,days,hours:included,filters,tick,onDay,hour}) {
    const {cumulative}=settings
    const [cursor,point]=useState(null),[width,resize]=useState(720)
    const frame=useRef(null), beforeClick=useRef([]), touch=useRef(false)
    const [pinned,pin]=useState(false)
    const hint=useMemo(()=>globalThis.matchMedia?.('(pointer:coarse)').matches?'touchHelp':'chartHelp',[])
    const dismiss=()=>{pin(false);point(null)}
    useEffect(()=>{
      const el=frame.current
      const measure=()=>{if(el.clientWidth) resize(Math.max(244,el.clientWidth))}
      measure()
      if(typeof ResizeObserver==='undefined') return
      const observer=new ResizeObserver(measure);observer.observe(el)
      return ()=>observer.disconnect()
    },[])
    const change=(key,v)=>{
      if(key==='grain') dismiss()
      const next=updateTrend(settings,key,v)
      try { localStorage.setItem(preferenceKey,JSON.stringify(next)) } catch { /* private mode */ }
      setSettings(next,key)
    }
    const hourly=grain==='hour'
    const range=hourly && !included ? {from,to,allTime} : null
    const {hours:loaded,error,retry}=useHours(range,filters,days,tick)
    const hours=included??loaded
    const waiting=hourly && (!hours || error)
    const rows=hourly?hours:days
    const buckets=useMemo(()=>rows?trendWindow(rows,from,to,grain).buckets:[],[rows,from,to,grain])
    const {available,hidden}=useMemo(()=>trendParts(buckets,settings.hidden),[buckets,settings.hidden])
    const count=buckets.length
    const {bars,line,dense}=trendAxes(settings,count,width)
    const {keys,points,left,right}=useMemo(()=>trendSeries(buckets,{bars,line,hidden,cumulative}),[buckets,bars,line,hidden,cumulative])
    const stacked=bars==='tokens'||bars==='cost'
    const hasData=useMemo(()=>buckets.some(b=>b.requests),[buckets])
    const active=buckets[cursor], hasLine=line!=='off', hasBars=bars!=='off'
    const label=k=>k==='tokens'?'Token':t(k==='week'?'byWeek':k==='month'?'byMonth':k)
    const lineLabel=(cumulative?t('cumulative')+' · ':'')+label(line)
    const running=cumulative && active?{label:lineLabel,partial:points[cursor].partial,
      amount:value(line,points[cursor].dot)+(points[cursor].partial?' *':'')}:null
    const modeNote=settings.line==='off' && hasLine?t('barAsLine'):dense?t('dense'):''
    const choose=b=>onDay(b.from,b.to,b.hour)
    const dropdown=(key,options,selected)=>h('label',null,t(key),h('select',{value:selected,onChange:e=>change(key,e.target.value)},
      options.map(k=>h('option',{key:k,value:k},label(k)))))
    function legend(k) {
      const visible=!hidden.includes(k)
      const toggle=(event)=>{
        if(event.detail===2) return
        beforeClick.current=hidden
        change('hidden',legendHidden(hidden,k,event.shiftKey,available))
      }
      return h('button',{type:'button',key:k,'aria-pressed':visible,'aria-description':t('legendHelp'),title:t('legendHelp'),onClick:toggle,
        onDoubleClick:()=>change('hidden',legendHidden(beforeClick.current,k,true,available))},
        h('i',{style:{background:color(k)}}),t(k))
    }
    const narrow=width<520, pad=narrow?48:67, top=17, bottom=narrow?193:243
    const x0=hasBars?pad:8, x1=width-(hasLine?pad:8), step=(x1-x0)/Math.max(count,1)
    const center=i=>x0+step*(i+0.5), barWidth=Math.max(1,Math.min(52,step*0.7))
    const y=(v,max)=>bottom-(bottom-top)*v/max
    const svg=[], grid='var(--ui-border)', ink='var(--ui-muted)', stroke=color('line')
    const text=(key,x,y,anchor,s,fill=ink)=>h('text',{key,x,y,fill,textAnchor:anchor,fontSize:narrow?10:11},s)
    for(let i=0;i<=4;i++) {
      const pos=y(i,4)
      svg.push(h('line',{key:'g'+i,x1:x0,x2:x1,y1:pos,y2:pos,stroke:grid,strokeDasharray:i?'3 4':undefined}))
      if(hasBars) svg.push(text('l'+i,x0-6,pos+4,'end',value(bars,left*i/4,true)))
      if(hasLine) svg.push(text('r'+i,x1+6,pos+4,'start',value(line,right*i/4,true),color('line-label')))
    }
    const dayTicks=hourly && count>24 && step*24<100
    const stride=dayTicks?24*Math.ceil(65/(step*24)):hourly?([1,2,3,4,6,8,12,24].find(s=>s*step>=48)||24):Math.max(1,Math.ceil((grain==='month'?72:56)/step))
    const path=useMemo(()=>hasLine?linePath(points,x0,step,top,bottom,right):'',[hasLine,points,x0,step,bottom,right])
    const focusIndex=cursor??(hourly?hour:null)
    if(points[focusIndex]) {
      const x=center(focusIndex)
      if(step>=5) svg.push(h('rect',{key:'bg',x:x-step/2,y:top,width:step,height:bottom-top,fill:hasLine?color('highlight'):'var(--ui-soft)'}))
      else svg.push(h('line',{key:'guide',x1:x,x2:x,y1:top,y2:bottom,stroke:hasLine?stroke:ink,strokeDasharray:'3 3'}))
    }
    if(hasBars) points.forEach(({stack},i)=>{
      const x=center(i),focus=i===focusIndex
      let v=0
      stack.forEach((n,j)=>{
        if(!n) return
        const height=y(v,left)-y(v+n,left);v+=n
        svg.push(h('rect',{key:i+'-'+j,x:x-barWidth/2,y:y(v,left),width:barWidth,height,fill:color(keys[j]),opacity:focus?1:0.96}))
      })
    })
    const ticks=[]
    for(let i=0;i<count;i+=stride) ticks.push(i)
    if(dayTicks && ticks.length) {
      if(ticks.length>1 && (count-1-ticks.at(-1))*step<70) ticks.pop()
      ticks.push(count-1)
    }
    for(const i of ticks) {
      const b=buckets[i],x=Math.max(26,Math.min(width-26,center(i)))
      const date=from.slice(0,4)===to.slice(0,4)?b.from.slice(5):b.from.slice(2)
      svg.push(text('x'+i,x,bottom+20,'middle',dayTicks?date:b.label))
      if(hourly&&!dayTicks&&count>24&&b.hour===0) svg.push(text('d'+i,x,bottom+34,'middle',date))
    }
    if(path) {
      for(const [k,c,w] of [['halo','var(--ui-bg)',5],['line',stroke,2.25]]) svg.push(h('path',{key:k,d:path,fill:'none',stroke:c,strokeWidth:w,strokeLinejoin:'round',strokeLinecap:'round'}))
      const marker=i=>{
        const dot=points[i]?.dot
        if(dot!=null) svg.push(h('circle',{key:'p'+i,cx:center(i),cy:y(dot,right),r:i===cursor?4.5:2.6,fill:stroke,stroke:'var(--ui-bg)',strokeWidth:i===cursor?2:1}))
      }
      if(step>=8) points.forEach((_,i)=>marker(i))
      else if(active) marker(cursor)
    }
    function navigate(e) {
      if(e.key==='Escape') {dismiss();return}
      pin(false)
      if(e.key==='Enter' && active) {e.preventDefault();choose(active);return}
      if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key)) return
      e.preventDefault()
      point(e.key==='Home'?0:e.key==='End'?count-1:Math.max(0,Math.min(count-1,(cursor??0)+(e.key==='ArrowRight'?1:-1))))
    }
    const locate=e=>{
      const rect=e.currentTarget.getBoundingClientRect()
      return trendIndex((e.clientX-rect.left)/rect.width,count)
    }
    svg.push(h('rect',{key:'hot',x:x0,y:0,width:x1-x0,height:bottom+36,fill:'transparent',
      onPointerMove:e=>{if(e.pointerType!=='touch'){if(!e.buttons) pin(false);point(locate(e))}},
      onPointerDown:e=>{touch.current=e.pointerType==='touch'},
      onClick:e=>{
        const i=locate(e)
        if(touch.current && (!pinned || cursor!==i)){pin(true);point(i)} else choose(buckets[i])
      }}))
    return h('section',{className:'combo'},
      h('header',null,h('h2',null,t('trend')),h('div',{className:'row axis-picks'},
        dropdown('bars',barOptions,settings.bars),dropdown('line',lineOptions,settings.line),dropdown('grain',grains,choice),
        h('button',{type:'button',className:'border','aria-pressed':cumulative,title:t('cumulativeHelp'),onClick:()=>change('cumulative',!cumulative)},t('cumulative')))),
      h('header',{className:'legend'},h('div',{className:'row'},
        stacked?available.map(legend):hasBars&&h('span',null,h('i',{style:{background:color('requests')}}),t('requests')),
        hasLine&&h('span',{className:'line-key'},h('i'),lineLabel),
        stacked&&hidden.length>0&&h('button',{type:'button',onClick:()=>change('hidden',[])},t('restoreAll'))),
        h('small',null,label(grain),modeNote?' · '+modeNote:'')),
      h('div',{ref:frame,className:'trend-frame',
        onPointerLeave:e=>{if(e.pointerType!=='touch'&&!pinned) dismiss()},
        onBlur:e=>{if(!e.currentTarget.contains(e.relatedTarget)) dismiss()}
      },
        waiting?h('div',{className:'trend-wait',role:'status',style:{height:bottom+42}},
          error?h(React.Fragment,null,t('failed'),h('button',{type:'button',className:'border',onClick:retry},t('retry'))):t('loading')):
        h('svg',{role:'img',tabIndex:0,'aria-label':[t('trend'),label(bars),lineLabel,t(hint)].join(' · '),
          width:'100%',height:bottom+42,onFocus:()=>point(i=>i??0),onKeyDown:navigate},svg),
        !waiting&&active&&h(Tooltip,{b:active,t,available,running,position:trendTipPosition(center(cursor),width),
          onClose:pinned?dismiss:null,onDrill:()=>choose(active)})),
      h('small',{className:'trend-help'},waiting?' ':!hasData?t('empty'):hasLine&&!path?t('noSeries'):(stacked?t('legendHelp')+' · ':'')+t(hint)))
  }
}

// Keep the same four nonzero levels as the yearly calendar, but normalize each weekday first.
function weekAverages({grid,counts},metric) {
  return grid.map((cell,i)=>{
    const n=counts[Math.floor(i/24)]
    if(!n || (metric==='cost' && cell.unpriced && cell.requests===cell.unpriced)) return null
    return cell[metric]/n
  })
}
function modelShares({models,bins},metric) {
  const ranked=models.filter(m=>m[metric]>0).sort((a,b)=>b[metric]-a[metric])
  const labels=ranked.slice(0,5).map(r=>r.model)
  if(ranked.length>5) labels.push(null)
  const bands=bins.map(b=>{
    const values=labels.map(()=>0)
    let total=0
    for(const row of b.values) {
      if(!row[metric]) continue
      const idx=labels.indexOf(row.model)
      values[idx<0?labels.length-1:idx]+=row[metric]
      total+=row[metric]
    }
    return {from:b.from,to:b.to,total,shares:values.map(v=>total?v/total:0)}
  })
  return {labels,bands}
}

function createHabitView(React,short,levels) {
  const {createElement:h,useState}=React
  const n=value=>value==null?'—':value.toLocaleString(undefined,{maximumFractionDigits:1})
  const pc=(part,total)=>total?(100*part/total).toFixed(1)+'%':'—'
  const pad=x=>String(x).padStart(2,'0')
  const time=(hour,minute=0)=>pad(hour)+':'+pad(minute)
  const color=i=>'var(--plot-'+['cacheRead','output','input','line','cacheWrite'][i]+')'
  const value=(k,v)=>v==null?'—':k==='cost'?(v>0&&v<0.01?'<¥0.01':'¥'+v.toFixed(2)):k==='requests'?(v>0&&v<0.1?'<0.1':n(v)):short(v)
  const picker=(t,metric,set)=>h('div',{className:'row habit-pick'},['requests','tokens','cost'].map(k=>
    h('button',{type:'button',key:k,'aria-pressed':metric===k,onClick:()=>set(k)},t(k))))
  function Weekly({p,t}) {
    const [metric,set]=useState('requests'),[focus,point]=useState(null)
    const days=t('weekdayNames').split('|'), values=weekAverages(p,metric), shades=levels(values)
    const peak=values.indexOf(Math.max(...values.map(v=>v??-1)))
    const index=focus!=null&&p.counts[Math.floor(focus/24)]?focus:peak>=0?peak:p.counts.findIndex(Boolean)*24
    const describe=i=>{
      const w=Math.floor(i/24), h=i%24, cell=p.grid[i]
      const text=days[w]+' '+time(h)+'–'+time(h+1)+' · '
      if(!p.counts[w]) return text+t('outsideWeek')
      return text+t('perDay')+' '+value(metric,values[i])+' · '+t('sumWeek')+' '+value(metric,values[i]==null?null:cell[metric])+(metric==='cost'&&cell.unpriced?' *':'')
    }
    function move(e,i) {
      const delta={ArrowLeft:-1,ArrowRight:1,ArrowUp:-24,ArrowDown:24}[e.key]
      if(!delta) return
      e.preventDefault()
      let next=i+delta
      if(Math.abs(delta)===1 && Math.floor(next/24)!==Math.floor(i/24)) return
      while(next>=0 && next<168 && !p.counts[Math.floor(next/24)]) next+=delta
      e.currentTarget.parentElement.querySelector('[data-slot="'+next+'"]')?.focus()
    }
    return h('section',null,h('header',null,h('h2',null,t('weeklyMap')),picker(t,metric,set)),
      h('small',null,t('weeklyNote')),
      h('div',{className:'scroll'},h('div',{className:'week-grid'},h('span',null),
        Array.from({length:24},(_,i)=>h('small',{key:i},pad(i))),
        days.map((day,w)=>h(React.Fragment,{key:day},h('small',null,day),
          values.slice(w*24,w*24+24).map((v,j)=>{
            const i=w*24+j
            return h('button',{type:'button',disabled:!p.counts[w],key:j,'data-slot':i,'aria-label':describe(i),tabIndex:i===index?0:-1,
              className:(v==null?'no-slot':'level-'+shades[i])+(i===index?' picked':''),
              onKeyDown:e=>move(e,i),onFocus:()=>point(i),onMouseEnter:()=>point(i),onClick:()=>point(i)})
          }))))),
      h('div',{className:'row heat-caption'},h('small',{'aria-live':'polite'},describe(index)),
        h('small',null,t('low'),[0,1,2,3,4].map(i=>h('i',{key:i,className:'level-'+i})),t('high'))))
  }
  function Rhythm({p,t,total}) {
    const r=p.rhythm
    const stats=[['daysUsed',r.active+' / '+r.days],['dailyMean',n(r.mean)],['dailyMedian',n(r.median)],
      ['weekdayMean',n(r.weekday)],['weekendMean',n(r.weekend)],['nightShare',pc(r.night,total)]]
    return h('section',null,h('header',null,h('h2',null,t('rhythm')),h('small',null,t('rhythmNote'))),
      h('div',{className:'habit-stats'},stats.map(([k,v])=>h('div',{key:k},h('small',null,t(k)),h('b',null,v)))))
  }
  function Team({p,t}) {
    const [main,agent]=p.groups
    const side=(g,i)=>h('div',{className:'row'},h('i',{style:{background:color(i)}}),t(i?'agentSide':'mainSide'),h('small',null,g.favorite||'—'))
    return h('section',null,h('header',null,h('h2',null,t('teamStats')),h('small',null,t('teamNote'))),
      h('header',{className:'team-head'},side(main,0),side(agent,1)),
      ['requests','tokens','output','cost'].map(k=>{
        const total=main[k]+agent[k]
        const label=g=>value(k,k==='cost'&&g.unpriced===g.requests&&g.requests?null:g[k])+' · '+pc(g[k],total)
        return h('div',{className:'team-row',key:k},h('small',null,t(k)),h('span',null,label(main)),
          h('div',{className:'team-track'},total>0&&[main,agent].map((g,i)=>h('i',{key:i,style:{width:g[k]/total*100+'%',background:color(i)}}))),
          h('span',null,label(agent)))
      }))
  }
  function Evolution({p,t}) {
    const [metric,set]=useState('requests'),[cursor,point]=useState(null)
    const {labels,bands}=modelShares(p,metric)
    const selected=bands[cursor]??bands.filter(b=>b.total).at(-1)
    const fill=i=>i===5?'var(--ui-muted)':color(i)
    const range=b=>b.from+(b.from===b.to?'':' – '+b.to)
    const label=i=>labels[i]??t('otherModels')
    return h('section',null,h('header',null,h('h2',null,t('evolution')),picker(t,metric,set)),
      labels.length?h(React.Fragment,null,
        h('div',{className:'scroll'},h('div',{className:'share-plot'},bands.map((b,j)=>h('button',{key:b.from,type:'button',
          className:b===selected?'picked':'',onMouseEnter:()=>point(j),onClick:()=>point(j),onFocus:()=>point(j),
          tabIndex:b===selected?0:-1,onKeyDown:e=>{
            if(e.key!=='ArrowLeft'&&e.key!=='ArrowRight') return
            e.preventDefault()
            const item=e.key==='ArrowLeft'?e.currentTarget.previousElementSibling:e.currentTarget.nextElementSibling
            item?.focus()
          },
          'aria-label':range(b)+' · '+b.shares.map((s,i)=>label(i)+' '+pc(s,b.total?1:0)).join(' · ')},
          b.shares.map((s,i)=>h('i',{key:i,style:{height:s*100+'%',background:fill(i)}})))))),
        h('header',null,h('small',null,bands[0].from),h('strong',null,range(selected)),h('small',null,bands.at(-1).to)),
        h('div',{className:'row share-legend'},labels.map((_,i)=>h('small',{key:i},h('i',{style:{background:fill(i)}}),label(i)+' '+pc(selected.shares[i],selected.total?1:0)))))
        :h('p',{className:'muted'},t('noSeries')))
  }
  function Records({p,t,sessions,open}) {
    const cards=[]
    for(const [key,r] of Object.entries(p.records)) {
      if(!r) continue
      const session=r.session&&sessions.find(s=>s.key===r.session)
      const stamp=r.day+(r.end?' – '+r.end:r.hour!=null?' '+time(r.hour,r.minute):'')
      const label=session?.label||r.session||stamp
      const amount=r.days?n(r.days)+' '+t('days'):r.count?n(r.count)+' '+t('sessions'):
        key==='tokenSession'?short(r.tokens)+' Token':key.startsWith('cost')?value('cost',r.cost)+(r.unpriced?' *':''):n(r.requests)+' '+t('requests')
      cards.push(h('button',{type:'button',className:'border',key,title:label,onClick:()=>open(r,label)},
        h('small',null,t(key)+' ↗'),h('b',null,amount),h('span',null,label)))
    }
    return h('section',null,h('h2',null,t('records')),h('small',null,t('recordNote')),h('div',{className:'record-grid'},cards))
  }
  return function HabitView({p,t,total,sessions,open}) {
    return h('div',{className:'habit-view'},p.groups.some(g=>g.unpriced)&&h('small',null,t('incompleteCost')),
      h(Weekly,{p,t}),h(Rhythm,{p,t,total}),h(Team,{p,t}),p.bins.length>1&&h(Evolution,{p,t}),h(Records,{p,t,sessions,open}))
  }
}

function periodRange(period,today,custom) {
  if(period==='allTime') return {allTime:true}
  if(period==='custom') return {from:custom[0],to:custom[1]}
  const from=period==='year'?today.slice(0,4)+'-01-01':
    new Date(Date.parse(today)-({today:0,week:6,month:29}[period])*86400000).toISOString().slice(0,10)
  return {from,to:today}
}

function reportQuery({from,to,allTime,year,filters,hour,hourly=false,routes=false,profile=false}) {
  const params={action:'report',...(allTime?{allTime:'1'}:{from,to}),...filters}
  if(year!=null) params.year=year
  if(routes) params.routes='1'
  if(profile) params.profile='1'
  if(hourly || (!allTime && from===to)) params.hourly=hourly==='trend'?'trend':'1'
  if(hour!=null) params.hour=hour
  return '?'+new URLSearchParams(params)
}

const defaultSort={key:'tokens',ascending:false}
const namesOrder=new Intl.Collator(undefined,{numeric:true,sensitivity:'base'})
function routeOptions(pairs,key,selection) {
  const values=new Set()
  for(const pair of pairs) {
    if(key==='model' && selection.provider!=null && selection.provider!==pair.provider) continue
    values.add(pair[key])
  }
  if(selection[key]!=null) values.add(selection[key])
  return [...values].sort(namesOrder.compare)
}
function selectRoute(pairs,current,key,value) {
  const next={...current}
  if(value==null) delete next[key]
  else next[key]=value
  if(key==='provider' && next.provider!=null && next.model!=null &&
    !pairs.some(p=>p.provider===next.provider && p.model===next.model)) delete next.model
  return next
}

function nextSort(current,key) {
  return {key,ascending:current.key===key?!current.ascending:key==='label'}
}
function metricValue(r,key) {
  if(key==='hit') {
    const input=r.input+r.cacheRead+r.cacheWrite
    return input?100*r.cacheRead/input:null
  }
  if(key==='speed') return r.ms?1000*r.generated/r.ms:null
  if(key==='cost' && r.unpriced && r.unpriced===r.requests) return null
  return r[key]
}
function sortRows(rows,{key,ascending}=defaultSort,label=r=>r.label) {
  const value=key==='label'?label:r=>metricValue(r,key)
  return [...rows].sort((a,b)=>{
    const x=value(a),y=value(b)
    if(x==null || y==null) return Number(x==null)-Number(y==null)
    const diff=key==='label'?namesOrder.compare(x,y):x-y
    return ascending?diff:-diff
  })
}

const tableMetrics=['cost','tokens','requests','input','cacheRead','cacheWrite','output','hit','speed']
function tableView(filtered,preferred=defaultSort) {
  // Work on raw values before pagination. Unavailable prices and measurements are not zero.
  const rows=filtered.filter(r=>tableMetrics.some(k=>{
    const value=metricValue(r,k)
    return value!=null && value!==0
  }))
  const cols=tableMetrics.filter(k=>rows.some(r=>metricValue(r,k)!==0))
  const sort=preferred.key==='label'||cols.includes(preferred.key)?preferred:
    cols.includes('tokens')?defaultSort:{key:cols.includes('requests')?'requests':cols[0]??'label',ascending:false}
  return {rows,cols,sort}
}

const fields=['input','cacheRead','cacheWrite','output','peak']
const modelId=name=>name.trim().toLowerCase()
function priceRows(rates,missing,sort={key:'label',ascending:true}) {
  const pending=[...new Set(missing.map(modelId))].filter(id=>id && !Object.hasOwn(rates,id))
  const unknown=pending.map(label=>({label}))
  const priced=Object.entries(rates).map(([label,rate])=>({label,...rate}))
  return [...sortRows(unknown,sort),...sortRows(priced,sort)]
}
function priceUpdate(model,values) {
  const result={action:'save',model:modelId(model)}
  if(!result.model || result.model.length>200) throw Error('model')
  for(const key of fields) {
    const raw=values[key], n=Number(raw)
    if(raw==null || String(raw).trim()==='' || !Number.isFinite(n) || n<(key==='peak'?1:0) || n>1000000) throw Error('price')
    result[key]=n
  }
  return result
}

function plugin(React,css,strings,makeCharts,{createTrend,readTrend,resolveGrain,createHabitView,activityLevels}) {
  const {createElement:h,useEffect,useState}=React
  const {Heatmap,formatTokens:short}=makeCharts(React)
  const Trend=createTrend(React,short,useHours)
  const HabitView=createHabitView(React,short,activityLevels)
  const id='usage-prism', endpoint='/usage-prism'
  const day=ms=>new Date(ms+28800000).toISOString().slice(0,10)
  const hit=r=>{const v=metricValue(r,'hit');return v==null?'—':v.toFixed(1)+'%'}
  const speed=r=>{const v=metricValue(r,'speed');return v==null?'—':v.toFixed(1)+' t/s'}
  const money=r=>r.unpriced && r.unpriced===r.requests?'—':'¥'+r.cost.toFixed(2)+(r.unpriced?' *':'')
  const button=(text,onClick,props={})=>h('button',{type:'button',onClick,...props},text)
  const notice=text=>text?h('div',{className:'notice',role:'status'},text):null
  const line=(...children)=>h('div',{className:'row'},...children)
  const style=()=>h('style',null,css)
  const icon=()=>h('svg',{width:18,height:18,viewBox:'0 0 36 36','aria-hidden':true,fill:'none',stroke:'currentColor',strokeWidth:2.8,strokeLinecap:'round',strokeLinejoin:'round'},h('path',{d:'M16 5 4 27h24L16 5ZM8 20h7l16-7.5M25 20h6m-4 3.5 4 1.5'}))
  async function api(query,body,signal) {
    const r=await fetch(endpoint+query,{signal,cache:'no-store',...(body?{method:'POST',headers:{'Content-Type':'application/json','X-Usage-Prism':'1'},body:JSON.stringify(body)}:{})})
    const value=await r.json()
    if (!r.ok) throw Error(value.error || 'failed')
    return value
  }
  function useReport(query,refresh,{view,once=false}={}) {
    const [state,set]=useState({})
    useEffect(()=>{
      if (!query) return
      const c=new AbortController(); let timer
      async function load() {
        let wait=20000
        try {
          const data=await api(query,null,c.signal)
          if(data.status?.busy) wait=2200
          if(!c.signal.aborted) set({query,data,view})
        } catch(e) {
          wait=6000
          if(!c.signal.aborted) set(prev=>({...(prev.query===query?prev:{}),query,error:e.message}))
        }
        if (!once && !c.signal.aborted) timer=setTimeout(load,wait)
      }
      load()
      return ()=>{c.abort();clearTimeout(timer)}
    },[query,refresh,once])
    if(state.query===query) return state
    // Keep the previous report and its own labels mounted until the new range arrives.
    return view && state.data ? {...state,pending:true,error:null} : {}
  }
  function useHours(range,filters,days,tick) {
    const [retry,bump]=useState(0)
    const query=range?reportQuery({...range,filters,hourly:'trend'}):''
    // Use the main poll as a change signal, not a second timer for every chart.
    const revision=React.useMemo(()=>range?JSON.stringify(days.filter(r=>r.date>=range.from && r.date<=range.to)):'',
      [days,range?.from,range?.to])
    const {data,error}=useReport(query,tick+':'+retry+':'+revision,{once:true})
    return {hours:data?.hours,error,retry:()=>bump(n=>n+1)}
  }
  function TrendPanel({auto,...props}) {
    const [settings,configure]=useState(readTrend),[useAuto,setAuto]=useState(auto)
    const choice=useAuto?'auto':settings.grain
    const grain=resolveGrain(props.from,props.to,choice)
    const setSettings=(next,key)=>{configure(next);if(key==='grain') setAuto(false)}
    return h(Trend,{...props,settings,setSettings,grain,choice})
  }
  function Badge({wide,t,open}) {
    const {data,error}=useReport('?action=today')
    const label=error?t('failed'):!data?t('loading'):`${short(data.total.tokens)} · ${money(data.total)}`
    const hint=t('title')+' · '+label+(data?.status.busy?' · '+t('syncing'):'')
    return h(React.Fragment,null,style(),button([h('span',{key:'i'},icon()),wide&&h('span',{key:'l'},t('todayUsage')),wide&&h('b',{key:'n'},(data?.status.busy?'… ':'')+label)],open,{className:'usi badge',title:hint,'aria-label':hint}))
  }
  function heading(key,text,sort,onSort) {
    const active=sort.key===key
    const direction=active?(sort.ascending?'ascending':'descending'):undefined
    return h('th',{key,scope:'col','aria-sort':direction},
      h('button',{type:'button',className:'sort-head',onClick:()=>onSort(nextSort(sort,key))},text,
        h('span',{'aria-hidden':true},active?(sort.ascending?'↑':'↓'):'↕')))
  }
  function PriceRow({t,model,rate,hidden,onSave}) {
    const form=React.useId()
    const [draft,edit]=useState({}),[saving,lock]=useState(false),[error,fail]=useState('')
    const name=model||draft.model||'', label=model||t('newModel')
    const value=k=>draft[k]??rate?.[k]??(k==='peak'?1:'')
    const change=e=>{edit({...draft,[e.target.name]:e.target.value});fail('')}
    async function submit(e) {
      e.preventDefault()
      if(saving) return
      lock(true);fail('')
      try {
        await onSave(priceUpdate(name,Object.fromEntries(fields.map(k=>[k,value(k)]))),!model)
        edit({})
      } catch(e) {fail(e.message==='duplicate'?'duplicatePrice':'saveError')} finally {lock(false)}
    }
    return h('tr',{hidden},
      h('td',null,model?h('span',null,model):h('input',{form,name:'model',value:name,autoFocus:true,required:true,maxLength:200,
        placeholder:t('model'),'aria-label':t('model'),onChange:change,disabled:saving}),
        model&&!rate&&h('small',null,t('emptyPrice'))),
      fields.map(k=>h('td',{key:k},h('input',{form,type:'number',name:k,step:'any',required:true,min:k==='peak'?1:0,max:1000000,
        'aria-label':label+' · '+t(k),value:value(k),placeholder:'—',onChange:change,disabled:saving}))),
      h('td',null,h('form',{id:form,onSubmit:submit},
        h('button',{type:'submit',className:'border',disabled:saving||!Object.keys(draft).length,'aria-label':t('save')+' · '+label},t(saving?'saving':'save')),
        error&&h('small',{role:'alert'},t(error)))))
  }
  function Prices({t,changed,missing,tick}) {
    const [rates,setRates]=useState(null),[failed,setFailed]=useState(false)
    const [query,search]=useState(''),[adding,add]=useState(false),[saved,notify]=useState('')
    const [sort,setSort]=useState({key:'label',ascending:true})
    useEffect(()=>{
      const c=new AbortController()
      api('?action=prices',null,c.signal).then(r=>{if(!c.signal.aborted){setRates(r);setFailed(false)}})
        .catch(()=>{if(!c.signal.aborted)setFailed(true)})
      return ()=>c.abort()
    },[tick])
    if(!rates) return notice(t(failed?'failed':'loading'))
    const rows=priceRows(rates,missing,sort), term=modelId(query)
    const matches=r=>r.label.includes(term)
    async function save(update,isNew) {
      if(isNew && rows.some(r=>r.label===update.model)) throw Error('duplicate')
      const {model,rate}=await api('',update)
      setRates(prev=>({...prev,[model]:rate}))
      if(isNew) {add(false);search('')}
      notify(model);changed()
    }
    return h('section',null,
      h('header',null,h('h2',null,t('prices')+' · '+rows.filter(matches).length),line(
        h('input',{type:'search',value:query,placeholder:t('find'),'aria-label':t('find'),onChange:e=>search(e.target.value)}),
        button(t(adding?'cancel':'newModel'),()=>add(!adding),{className:'border'}))),
      h('p',{className:'muted'},t('rule')),failed&&notice(t('failed')),saved&&notice(saved+' · '+t('saved')),
      h('div',{className:'scroll price-grid',onChange:()=>notify('')},h('table',{'aria-label':t('prices')},
        h('thead',null,h('tr',null,['label',...fields].map(k=>heading(k,t(k==='label'?'model':k),sort,setSort)),h('th',{scope:'col'},t('actions')))),
        h('tbody',null,adding&&h(PriceRow,{key:'new',t,onSave:save}),
          rows.map(({label})=>h(PriceRow,{key:'model:'+label,t,model:label,hidden:!label.includes(term),
            rate:Object.hasOwn(rates,label)?rates[label]:null,onSave:save}))))),
      !adding&&!rows.some(matches)&&h('p',{className:'muted'},t('noMatch')))
  }
  function Breakdown({rows,name,t,sort:preferred,onSort,onPick}) {
    const [query,setQuery]=useState(''),[limit,setLimit]=useState(60)
    const labelFor=r=>name==='kinds'?t(r.key==='title'?'autoTitle':r.key):r.label||t(name==='providers'?'missingProvider':'unknown')
    const filtered=rows.filter(r=>(labelFor(r)+' '+(name==='workspaces'?'':r.key)+' '+(r.detail||'')).toLowerCase().includes(query.toLowerCase()))
    const {rows:visible,cols,sort}=tableView(filtered,preferred)
    const list=sortRows(visible,sort,labelFor)
    return h('section',null,h('header',null,h('h2',null,t(name)+' · '+list.length),name!=='kinds'&&h('input',{type:'search',value:query,placeholder:t('find'),'aria-label':t('find'),onChange:e=>{setQuery(e.target.value);setLimit(60)}})),
      list.length?h('div',{className:'scroll'},h('table',null,h('thead',null,h('tr',null,['label',...cols].map(k=>heading(k,t(k==='label'?name:k),sort,onSort)))),
        h('tbody',null,list.slice(0,limit).map(r=>{
          const label=labelFor(r)
          return h('tr',{key:r.key},h('td',{title:[label,r.detail].filter(Boolean).join(' · ')},onPick&&r.key?button(label,()=>onPick(r.key,label),{className:'cut'}):h('span',{className:'cut'},label),
            name==='sessions'&&h('small',{className:'cut'},(r.parent?t('child')+' · ':'')+r.detail)),
            cols.map(k=>h('td',{key:k},k==='cost'?money(r):k==='speed'?speed(r):k==='hit'?hit(r):k==='requests'?r[k].toLocaleString():short(r[k]))))
        })))):h('p',{className:'muted'},t(query && rows.length?'noMatch':'empty')),list.length>limit&&button(t('more'),()=>setLimit(limit+60)))
  }
  function Habits({info,t}) {
    const [focus,point]=useState(null)
    const {requests,streak,start,best,model,children,weekdays,eligible,peak,hours}=info
    const hour=n=>String(n%24).padStart(2,'0')+':00'
    const percent=(n,total=requests)=>total?(100*n/total).toFixed(1)+'%':'—'
    const cards=[['streak',streak+' '+t('days')],['golden',start===null?'—':hour(start)+'–'+hour(start+3)],
      ['weekday',percent(weekdays)],['agents',percent(children)],['favorite',model||'—']]
    const max=Math.max(1,...hours)
    const readHour=i=>hour(i)+'–'+hour(i+1)+' · '+t('requests')+' '+hours[i].toLocaleString()
    return h('section',null,
      h('header',null,h('h2',null,t('habits')),h('small',null,t('completed')+' · '+requests.toLocaleString())),
      h('div',{className:'strip facts'},cards.map(([k,v])=>h('div',{className:'metric',key:k},h('small',null,t(k)),h('b',{title:v},v)))),
      requests?h(React.Fragment,null,
        h('header',null,h('strong',null,t('hourly')),h('small',{'aria-live':'polite'},focus===null?t('golden')+' · '+best.toLocaleString()+' ('+percent(best)+')':readHour(focus))),
        h('div',{className:'hours',onMouseLeave:()=>point(null),onBlur:()=>point(null)},hours.map((n,i)=>{
          const golden=(i-start+24)%24<3
          return h('button',{key:i,type:'button','aria-label':readHour(i),title:readHour(i),onFocus:()=>point(i),onMouseEnter:()=>point(i),
            className:golden?'golden':'',onClick:()=>point(i)},
            h('i',{style:{height:n?Math.max(2,n/max*100)+'%':'0'}}),h('small',null,i%3===0?String(i).padStart(2,'0'):''))
        })),
        line(h('small',null,t('weekend')+' '+percent(requests-weekdays)),
          eligible>0&&h('small',null,t('peakUsage')+' '+peak.toLocaleString()+' / '+eligible.toLocaleString()+' · '+t('offPeak')+' '+percent(eligible-peak,eligible)))):
        h('p',{className:'muted'},t('empty')),
      h('p',{className:'muted'},t('habitNote')))
  }
  function Overhead({data,t}) {
    const {overhead,overheadTotal,web}=data
    const label=k=>t(k==='title'?'autoTitle':k)
    const summary=r=>r.requests.toLocaleString()+' '+t('calls')+' · '+short(r.tokens)+' Token · '+money(r)
    return h('section',null,
      h('header',null,h('h2',null,t('overhead')),h('strong',null,summary(overheadTotal))),
      h('p',{className:'muted'},t('overheadNote')),
      overhead.length?[...overhead].sort((a,b)=>b.tokens-a.tokens).map(r=>h('details',{key:r.key},
        h('summary',null,label(r.key),h('span',null,summary(r))),
        [...r.models].sort((a,b)=>b.tokens-a.tokens).map(m=>h('header',{key:m.key},m.label||t('unknown'),h('small',null,summary(m)))))):
        h('p',{className:'muted'},t('empty')),
      web===null?h('small',null,t('webDaily')):h('details',null,h('summary',null,t('webTools'),h('span',null,web.reduce((s,r)=>s+r.calls,0).toLocaleString()+' '+t('calls'))),
        web.map(r=>h('header',{key:r.tool},t(r.tool),h('small',null,r.calls.toLocaleString()+' '+t('calls')+' · '+t('errors')+' '+r.failed))),
        h('small',null,t('webNote'))))
  }
  function RouteFilters({pairs,route,change,t}) {
    function picker(key,all,title) {
      const options=routeOptions(pairs,key,route)
      // The empty provider key is a real group, distinct from the unfiltered option.
      return h('select',{'aria-label':t(title),value:route[key]==null?'':'='+route[key],
        onChange:e=>change(selectRoute(pairs,route,key,e.target.value?e.target.value.slice(1):null))},
        h('option',{value:''},t(all)),options.map(v=>h('option',{key:v,value:'='+v},v||t('missingProvider'))))
    }
    return h(React.Fragment,null,picker('provider','allProviders','providers'),picker('model','allModels','models'),
      (route.provider!=null || route.model!=null)&&button('×',()=>change({}),{className:'border','aria-label':t('clearRoute'),title:t('clearRoute')}))
  }
  function Page({t,close}) {
    const today=day(Date.now()), year=+today.slice(0,4)
    const [tab,go]=useState('overview'),[period,setPeriod]=useState('month')
    const [sorts,setSorts]=useState({})
    const [custom,setCustom]=useState([today,today]),[heatYear,setYear]=useState(year),[filter,setFilter]=useState(null)
    const [tick,bump]=useState(0),[route,setRoute]=useState({})
    const [chosen,setChosen]=useState(null)
    const [scope,setScope]=useState('all')
    const [heatMetric,setHeatMetric]=useState('tokens')
    const [hour,setHour]=useState(null),[auto,setAuto]=useState(0)
    const selectPeriod=k=>{setPeriod(k);setHour(null);setAuto(n=>k==='today'?n+1:0)}
    const onDay=(date,end=date,slot=null)=>{setCustom([date,end]);setPeriod('custom');setHour(slot);setAuto(n=>n+1)}
    const refresh=()=>bump(v=>v+1)
    const range=periodRange(period,today,custom)
    const {from,to,allTime}=range
    const valid=allTime || (from&&to&&from<=to&&Date.parse(to)-Date.parse(from)<=3660*86400000)
    const filters={scope,...filter?.query,...route,...(chosen?{session:chosen.id}:{})}
    const showRoutes=tab==='overview'||tab==='habits'
    const request={...range,year:heatYear,filters,hour,routes:showRoutes,profile:tab==='habits'}
    const {data,error,pending,view=request}=useReport(valid?reportQuery(request):'',tick,{view:request})
    const {year:shownYear,hour:slot}=view
    const start=data?.from??today, end=data?.to??today
    const seg=(keys,current,select)=>line(...keys.map(k=>button(t(k),()=>select(k),{key:k,'aria-pressed':k===current})))
    const summary=data?.total,status=data?.status
    const previous=data?.previousYear, next=Math.min(data?.nextYear??year,year)
    const yearButton=(arrow,target)=>button(arrow,()=>setYear(target),{title:String(target),'aria-label':String(target)})
    const charts={days:data?.days,from:start,to:end,year:shownYear,zh:t('language')==='zh',onDay}
    const page=React.useRef(null)
    function openRecord(r,label) {
      if(page.current) page.current.scrollTop=0
      if(r.session) {setChosen({id:r.session,label});go('sessions')}
      else {onDay(r.day,r.end??r.day,r.hour??slot);go('overview')}
    }
    const drill={models:'model',workspaces:'workspace',providers:'provider'}
    const detail=name=>h(Breakdown,{key:name,rows:data[name],name,t,sort:sorts[name]??defaultSort,
      onSort:next=>setSorts(prev=>({...prev,[name]:next})),
      onPick:drill[name]?(key,label)=>{
        if(name==='workspaces') setFilter({label,query:{workspace:key}})
        else setRoute({...route,[drill[name]]:key})
        go('sessions')
      }:null})
    const metrics=summary&&[['cost',money(summary)],['tokens',short(summary.tokens)],['requests',summary.requests.toLocaleString()],['hit',hit(summary)],['speed',speed(summary)]]
    return h('div',{className:'usi page',ref:page},style(),h('main',null,
      h('header',null,line(icon(),h('h1',null,t('title')),h('small',null,t('tz'))),line(button(t('retry'),refresh),button('← '+t('close'),close,{className:'border'}))),
      h('nav',null,seg(['overview','models','providers','workspaces','sessions','habits','overhead','prices'],tab,go)),
      tab==='prices'?h(Prices,{t,tick,missing:data?.missing||[],changed:refresh}):h(React.Fragment,null,
        h('header',null,seg(['today','week','month','year','allTime','custom'],period,k=>{if(k==='custom'&&period!=='custom')setCustom(allTime?[start,end]:[from,to]);selectPeriod(k)}),
          h('div',{className:'row scope-picks'},
            h('select',{value:scope,'aria-label':t('sessionScope'),onChange:e=>setScope(e.target.value)},
              ['all','root','children'].map(k=>h('option',{key:k,value:k},t(k)))),
            showRoutes&&h(RouteFilters,{pairs:data?.routes??[],route,change:setRoute,t}))),
        period==='custom'&&line(...custom.map((d,i)=>h('input',{key:i,'aria-label':t(i?'to':'from'),type:'date',value:d,onChange:e=>{setHour(null);setCustom(custom.map((v,j)=>i===j?e.target.value:v))}})),hour!==null&&button('× '+String(hour).padStart(2,'0')+':00 · '+t('wholeDay'),()=>setHour(null),{className:'border'}),button(t('reset'),()=>selectPeriod('month'))),
        !showRoutes&&Object.keys(route).map(key=>{
          const label=t(key==='model'?'models':'providers')+' · '+(route[key]||t('missingProvider'))
          return button('× '+label,()=>setRoute(selectRoute([],route,key,null)),{key,'aria-label':t('back')+' · '+label,className:'cut border'})
        }),
        filter&&button('× '+filter.label,()=>setFilter(null),{title:t('back'),'aria-label':t('back'),className:'cut border'}),
        chosen&&button('× '+t('sessions')+' · '+chosen.label,()=>setChosen(null),{className:'cut border',title:t('back')}),
        !valid?notice(t('invalid')):!data?(error?notice(line(t('failed'),button(t('retry'),refresh,{className:'border'}))):notice(t('loading'))):h(React.Fragment,null,
          error&&notice(line(t('failed'),button(t('retry'),refresh,{className:'border'}))),
          pending&&h('small',{role:'status',className:'report-pending'},t('loading')),
          h('div',{'aria-busy':!!pending,inert:pending||undefined},
          status.errors>0&&notice(t('partial')+' · '+status.errors),
          data.missing.length>0&&notice(button(t('unpriced')+data.missing.join(', ')+' →',()=>go('prices'),{className:'border'})),
          h('div',{className:'strip'},metrics.map(([key,value])=>h('div',{key,className:'metric',title:key==='tokens'?short(summary.tokens):t('detail')},h('small',null,t(key)),h('b',null,value)))),
          view.allTime && !summary.requests ? h('p',{className:'muted'},t('allTime')+' · '+t('empty')) :
            h('p',{className:'muted'},[slot===null?start+' — '+end:start+' '+String(slot).padStart(2,'0')+':00–'+String(slot+1).padStart(2,'0')+':00',
              ...fields.slice(0,4).filter(k=>summary[k]!==0).map(k=>t(k)+' '+short(summary[k]))].join(' · ')),
          tab==='overview'?h(React.Fragment,null,
            (!view.allTime || summary.requests>0)&&h(TrendPanel,{...charts,key:start+end+':'+auto,t,hour:slot,hours:data.hours,auto:!!auto,allTime:view.allTime,filters:view.filters,tick}),
            h('section',null,h('header',null,
              line(h('h2',null,t('activity')),previous!=null&&yearButton('‹',previous),shownYear,next>shownYear&&yearButton('›',next)),
              seg(['tokens','cost','requests'],heatMetric,setHeatMetric)),
              h(Heatmap,{...charts,metric:heatMetric}))):
          tab==='habits'?h(React.Fragment,null,h(Habits,{info:data.habits,t}),
            data.habits.profile&&data.habits.requests>0&&h(HabitView,{p:data.habits.profile,t,total:data.habits.requests,sessions:data.sessions,open:openRecord})):
          tab==='overhead'?h(React.Fragment,null,h(Overhead,{data,t}),detail('kinds')):detail(tab),
          h('p',{className:'muted'},t('detail')),
          h('div',{className:'sync-status'},status.busy&&line(t('syncing'),status.total?`${status.done} / ${status.total}`:'…',h('progress',{max:status.total||1,value:status.total?status.done:undefined})))
          )
        )
      )
    ))
  }
  return {inject:['slots','locale','layout'],apply(ctx) {
    ctx.effect(()=>ctx.locale.register(id,strings),'usage-prism: language')
    ctx.slots.inject('main',()=>ctx.slots.register({name:'main',key:id,locale:id,inject:()=>({close:()=>ctx.layout.selectPanel(null)})},Page))
    ctx.slots.inject('sidebar.footer.action',()=>ctx.slots.register({name:'sidebar.footer.action',id,order:30,locale:id,inject:()=>({open:()=>ctx.layout.selectPanel(id)})},Badge))
  }}
}

return plugin(React,css,strings,makeCharts,{createTrend,readTrend,resolveGrain,createHabitView,activityLevels});}});
