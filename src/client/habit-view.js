// Keep the same four nonzero levels as the yearly calendar, but normalize each weekday first.
export function weekAverages({grid,counts},metric) {
  return grid.map((cell,i)=>{
    const n=counts[Math.floor(i/24)]
    if(!n || (metric==='cost' && cell.unpriced && cell.requests===cell.unpriced)) return null
    return cell[metric]/n
  })
}
export function modelShares({models,bins},metric) {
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

export function createHabitView(React,short,levels,displayCost) {
  const {createElement:h,useState}=React
  const n=value=>value==null?'—':value.toLocaleString(undefined,{maximumFractionDigits:1})
  const pc=(part,total)=>total?(100*part/total).toFixed(1)+'%':'—'
  const pad=x=>String(x).padStart(2,'0')
  const time=(hour,minute=0)=>pad(hour)+':'+pad(minute)
  const color=i=>'var(--plot-'+['cacheRead','output','input','line','cacheWrite'][i]+')'
  const value=(k,v)=>v==null?'—':k==='cost'?(displayCost?displayCost(v):'¥'+v.toFixed(2)):k==='requests'?(v>0&&v<0.1?'<0.1':n(v)):short(v)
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
