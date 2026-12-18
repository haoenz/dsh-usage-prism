// Time keys here are civil Beijing dates supplied by the ledger. UTC arithmetic avoids browser DST.
const DAY=86400000, parts=['input','output','cacheRead','cacheWrite']
const barOptions=['tokens','cost','requests','off'], lineOptions=['cost','tokens','requests','hit','speed','off']
const grains=['auto','hour','day','week','month']
const preferenceKey='dsh-usage-prism:trend:v1'
const iso=ms=>new Date(ms).toISOString().slice(0,10)
const clock=n=>String(n).padStart(2,'0')+':00'

export function trendSettings(raw) {
  const bars=barOptions.includes(raw?.bars)?raw.bars:'tokens'
  const line=lineOptions.includes(raw?.line) && raw.line!==bars ? raw.line : bars==='cost'?'tokens':'cost'
  const grain=grains.includes(raw?.grain)?raw.grain:'auto'
  const hidden=parts.filter(k=>Array.isArray(raw?.hidden)&&raw.hidden.includes(k))
  return {bars,line,grain,cumulative:raw?.cumulative===true,hidden:hidden.length===parts.length?[]:hidden}
}
export function readTrend() {
  try { return trendSettings(JSON.parse(localStorage.getItem(preferenceKey))) } catch { return trendSettings() }
}
export function updateTrend(current,key,value) {
  const next={...current,[key]:value}
  // Swap colliding metrics; ratios and speed can only live on the line.
  if (next.line===next.bars) {
    if (key==='bars') next.line=current.bars
    else next.bars=barOptions.includes(current.line)?current.line:(value==='off'?'tokens':'off')
  }
  return trendSettings(next)
}
export function trendParts(buckets,selected) {
  const available=parts.filter(k=>buckets.some(b=>b[k]>0))
  const hidden=available.filter(k=>selected.includes(k))
  return {available,hidden:hidden.length===available.length?[]:hidden}
}
export function legendHidden(hidden,key,solo,available=parts) {
  if (solo) return hidden.length===available.length-1 && !hidden.includes(key)?[]:available.filter(k=>k!==key)
  if (hidden.includes(key)) return hidden.filter(k=>k!==key)
  return hidden.length===available.length-1?[]:[...hidden,key]
}
export function resolveGrain(from,to,choice) {
  if (choice!=='auto') return choice
  const span=(Date.parse(to)-Date.parse(from))/DAY+1
  return span===1?'hour':span<=31?'day':span<=112?'week':'month'
}

export function trendWindow(rows,from,to,grain) {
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
export function trendAxes({bars,line,cumulative},count,width) {
  const pad=width<520?48:67
  const dense=bars!=='off' && width-pad-(line==='off'?8:pad)<count*5
  if(dense || (cumulative && line==='off')) return {bars:'off',line:line==='off'?bars:line,dense}
  return {bars,line,dense}
}

export function trendSeries(buckets,{bars,line,hidden,cumulative}) {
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
export function linePath(points,x0,step,top,bottom,right) {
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

export function trendIndex(fraction,count) {
  return Math.max(0,Math.min(count-1,Math.floor(fraction*count)))
}

// Anchor the overlay beside the selected bucket, never in document flow.
export function trendTipPosition(x,width) {
  const size=Math.min(284,width), gap=16
  const left=x<=width/2?x+gap:x-gap-size
  return {left:Math.max(0,Math.min(left,width-size)),width:size}
}

export function createTrend(React,short,useHours) {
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
