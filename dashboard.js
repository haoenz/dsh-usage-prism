export function periodRange(period,today,custom) {
  if(period==='allTime') return {allTime:true}
  if(period==='custom') return {from:custom[0],to:custom[1]}
  const from=period==='year'?today.slice(0,4)+'-01-01':
    new Date(Date.parse(today)-({today:0,week:6,month:29}[period])*86400000).toISOString().slice(0,10)
  return {from,to:today}
}

export function reportQuery({from,to,allTime,year,filters,hour,hourly=false,routes=false,profile=false}) {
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
export function routeOptions(pairs,key,selection) {
  const values=new Set()
  for(const pair of pairs) {
    if(key==='model' && selection.provider!=null && selection.provider!==pair.provider) continue
    values.add(pair[key])
  }
  if(selection[key]!=null) values.add(selection[key])
  return [...values].sort(namesOrder.compare)
}
export function selectRoute(pairs,current,key,value) {
  const next={...current}
  if(value==null) delete next[key]
  else next[key]=value
  if(key==='provider' && next.provider!=null && next.model!=null &&
    !pairs.some(p=>p.provider===next.provider && p.model===next.model)) delete next.model
  return next
}

export function nextSort(current,key) {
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
export function sortRows(rows,{key,ascending}=defaultSort,label=r=>r.label) {
  const value=key==='label'?label:r=>metricValue(r,key)
  return [...rows].sort((a,b)=>{
    const x=value(a),y=value(b)
    if(x==null || y==null) return Number(x==null)-Number(y==null)
    const diff=key==='label'?namesOrder.compare(x,y):x-y
    return ascending?diff:-diff
  })
}

const tableMetrics=['cost','tokens','requests','input','cacheRead','cacheWrite','output','hit','speed']
export function tableView(filtered,preferred=defaultSort) {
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
export function priceRows(rates,missing,sort={key:'label',ascending:true}) {
  const pending=[...new Set(missing.map(modelId))].filter(id=>id && !Object.hasOwn(rates,id))
  const unknown=pending.map(label=>({label}))
  const priced=Object.entries(rates).map(([label,rate])=>({label,...rate}))
  return [...sortRows(unknown,sort),...sortRows(priced,sort)]
}
export function priceUpdate(model,values) {
  const result={action:'save',model:modelId(model)}
  if(!result.model || result.model.length>200) throw Error('model')
  for(const key of fields) {
    const raw=values[key], n=Number(raw)
    if(raw==null || String(raw).trim()==='' || !Number.isFinite(n) || n<(key==='peak'?1:0) || n>1000000) throw Error('price')
    result[key]=n
  }
  return result
}

export function plugin(React,css,strings,makeCharts,{createTrend,readTrend,resolveGrain,createHabitView,activityLevels}) {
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
