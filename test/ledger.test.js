import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join,dirname,basename} from 'node:path'
import {Ledger,dayOf,activeStreak} from '../src/server/ledger.js'
import {formatTokens} from '../src/client/charts.js'
import {priceRows,priceUpdate,reportQuery,routeOptions,selectRoute} from '../src/client/dashboard.js'
import {weekAverages,modelShares} from '../src/client/habit-view.js'
import {operations,handler,usageTool,observe} from '../src/server/index.js'
const time=Date.parse('2026-12-17T10:00:00+08:00')
const header={id:'s1',cwd:'/example',parentSession:'p'}
const usage={inputTokens:1_000_000,outputTokens:100,cacheReadTokens:400,cacheWriteTokens:200}
const evt=seq=>({seq,time,type:'compaction/summary',data:{usage,provider:'unit',model:'synthetic'}})
const price={model:'synthetic',input:1,output:10,cacheRead:5,cacheWrite:0,peak:2}
const range={from:'2026-12-17'}
function setup(t){
  const dir=mkdtempSync(join(tmpdir(),'usage-prism-test-'))
  const ledger=new Ledger(dir)
  t.after(()=>{ledger.close();assert.equal(dirname(dir),tmpdir());assert.match(basename(dir),/^usage-prism-test-/);rmSync(dir,{recursive:true})})
  return {ledger,dir}
}
test('all time resolves current filtered history through today, independent of heatmap year',async t=>{
  const {ledger}=setup(t)
  const now=Date.now(),today=dayOf(now),at=(seq,days)=>({...evt(seq),time:now-days*86400000})
  const empty=ledger.report({allTime:true})
  assert.equal(empty.from,today);assert.equal(empty.to,today);assert.equal(empty.total.requests,0)
  ledger.replace(header,[at(1,2),at(2,0),at(3,-2)],0)
  ledger.replace({id:'old',cwd:'/older'},[at(1,800)],0)
  const first=dayOf(now-800*86400000)
  const report=ledger.report({allTime:true,year:today.slice(0,4)})
  assert.equal(report.from,first);assert.equal(report.to,today);assert.equal(report.total.requests,3)
  assert.equal(ledger.report({allTime:true,year:first.slice(0,4)}).total.tokens,report.total.tokens)
  const child=ledger.report({allTime:true,scope:'children'})
  assert.equal(child.from,dayOf(now-2*86400000));assert.equal(child.total.requests,2)
  assert.equal(ledger.report({allTime:true,workspace:'/older'}).total.requests,1)
  assert.equal(ledger.report({allTime:true,provider:'absent'}).from,today)
  assert.equal(ledger.report({allTime:true,model:'absent'}).total.requests,0)
  ledger.replace({id:'backfill',cwd:'/other'},[at(1,4000)],0)
  ledger.status.updated=now
  const run=operations(ledger,{})
  const viaTool=JSON.parse(await usageTool(run).execute({action:'report',allTime:true}))
  assert.equal(viaTool.from,dayOf(now-4000*86400000));assert.equal(viaTool.total.requests,4)
  const res={statusCode:200,setHeader(){},end(body){this.data=JSON.parse(body)}}
  await handler(run)({method:'GET',url:'/usage-prism?action=report&allTime=1&hourly=trend'},res)
  assert.equal(res.statusCode,200);assert.equal(res.data.hours.reduce((n,r)=>n+r.requests,0),4)
  assert.throws(()=>ledger.report({from:viaTool.from,to:today}),/range/)
  for(const other of [{from:today},{to:today},{hour:0}]) assert.throws(()=>ledger.report({allTime:true,...other}),/range/)
})
test('compact Token display covers all units and rounding boundaries',()=>{
  assert.deepEqual([0,97,999,1000,12500,999999,1234567,2e9,3450e9].map(formatTokens),
    ['0','97','999','1K','12.5K','1M','1.23M','2B','3.45T'])
})
test('workspace display follows registry renames without merging equal names; provider drill includes only matching sessions',t=>{
  const {ledger}=setup(t)
  const other={...evt(2),data:{usage,model:'synthetic',provider:'other'}}
  ledger.replace(header,[evt(1)],0)
  ledger.replace({id:'other',cwd:'/elsewhere'},[other],0)
  ledger.auxiliary({sessionId:'other',time,model:'synthetic',usage,requestId:'missing'})
  ledger.status.updated=Date.now()
  let title='Alpha'
  const run=operations(ledger,{}, {list:()=>[{path:'/example',title},{path:'/elsewhere',title}]})
  const report=run({action:'report',...range})
  assert.deepEqual(report.workspaces.map(r=>r.label),['Alpha','Alpha'])
  assert.equal(report.sessions.every(r=>r.detail==='Alpha'),true)
  assert.equal(report.providers.length,3)
  assert.equal(report.providers.reduce((n,r)=>n+r.tokens,0),report.total.tokens)
  title='Renamed'
  const filtered=run({action:'report',...range,provider:'unit'})
  assert.deepEqual(filtered.workspaces.map(r=>[r.label,r.key]),[['Renamed','/example']])
  assert.equal(ledger.report({...range,workspace:'/example'}).workspaces[0].label,'example')
})
test('global streak can end yesterday, crossing midnight and year boundaries',()=>{
  const now=Date.parse('2026-01-01T16:05Z')
  assert.equal(activeStreak(['2025-12-31','2026-01-01'],now),2)
  assert.equal(activeStreak(['2025-12-31','2026-01-02'],now),1)
  assert.equal(activeStreak([],now),0)
})
test('habits exclude auxiliary and unsuccessful attempts, distinguish forks, count real peak windows and wrap at midnight',t=>{
  const {ledger}=setup(t)
  ledger.save('synthetic',price)
  const hour=(seq,h)=>({...evt(seq),time:Date.parse('2026-12-17T'+h+':00:00+08:00')})
  const attempt={type:'assistant/attempt',seq:3,time,data:{stream:[{type:'chunk',chunk:{type:'usage',usage}}]}}
  ledger.replace({...header,origin:'side'},[hour(1,'23'),hour(2,'00'),attempt],0)
  ledger.replace({...header,id:'agent',origin:'subagent'},[hour(4,'01'),hour(5,'10')],0)
  ledger.auxiliary({sessionId:'s1',requestId:'review',time,usage,model:'synthetic',auxKind:'auto-review'})
  const {total,habits:h,overhead,overheadTotal}=ledger.report(range)
  assert.equal(total.requests,6)
  assert.deepEqual([h.start,h.best,h.requests,h.weekdays,h.children,h.peak,h.eligible],[23,3,4,4,2,1,4])
  assert.equal(h.hours.reduce((a,b)=>a+b,0),4)
  assert.equal(h.model,'synthetic')
  assert.equal(overhead[0].key,'auto-review')
  assert.equal(overhead[0].models[0].tokens,overheadTotal.tokens)
  assert.equal(overheadTotal.requests,1)
  assert.equal(ledger.report({...range,model:'absent'}).habits.start,null)
})
test('extended habits use calendar days, separate true agents from forks, and count fixed ten-minute windows',t=>{
  const {ledger}=setup(t)
  ledger.save('synthetic',price)
  const at=(seq,stamp)=>({...evt(seq),time:Date.parse(stamp+':00+08:00')})
  ledger.replace({...header,id:'side',origin:'side'},[at(1,'2026-12-17T09:01'),at(2,'2026-12-17T09:07'),at(3,'2026-12-18T01:00')],0)
  ledger.replace({...header,id:'bot',origin:'subagent'},[at(1,'2026-12-17T09:09'),at(2,'2026-12-17T09:10')],0)
  ledger.auxiliary({requestId:'aux',sessionId:'side',time,usage,model:'synthetic',auxKind:'session-title'})
  const query={...range,to:'2026-12-24'}
  assert.equal(ledger.report(query).habits.profile,undefined)
  const report=ledger.report({...query,profile:'1'})
  const p=report.habits.profile
  assert.equal(p.grid.length,168);assert.deepEqual(p.counts,[1,1,1,2,1,1,1])
  assert.equal(weekAverages(p,'requests')[3*24+9],2)
  assert.equal(p.grid[3*24+9].requests,4)
  assert.equal(p.grid[3*24+9].cost,4*2.006)
  assert.deepEqual(p.groups.map(g=>g.requests),[3,2])
  assert.equal(p.groups[1].output,2*usage.outputTokens)
  assert.deepEqual(p.records.peakSessions,{day:'2026-12-17',hour:9,minute:0,count:2})
  assert.deepEqual(p.records.longest,{day:'2026-12-17',end:'2026-12-18',days:2})
  assert.equal(p.records.busyHour.requests,4);assert.equal(p.records.tokenSession.session,'side')
  assert.equal(p.rhythm.mean,5/8);assert.equal(p.rhythm.median,0);assert.equal(p.rhythm.night,1)
  assert.equal(p.rhythm.weekday,5/6);assert.equal(p.rhythm.weekend,0)
  const single=ledger.report({...range,profile:'1',hour:9,session:'bot',model:'synthetic',provider:'unit',scope:'children'})
  assert.equal(single.total.requests,2);assert.equal(single.sessions.length,1)
  assert.equal(single.habits.profile.records.peakSessions.count,1)
  assert.equal(weekAverages(single.habits.profile,'requests')[0],null)
  assert.equal(single.habits.profile.rhythm.weekend,null)
  assert.equal(ledger.report({...query,profile:'1',session:'absent'}).habits.profile.records.busyDay,null)
})
test('unpriced usage stays distinct from zero costs and missing weekdays',t=>{
  const {ledger}=setup(t);ledger.replace(header,[evt(1)],0)
  const params=Object.fromEntries(new URLSearchParams(reportQuery({...range,to:range.from,filters:{session:'s1'},profile:true})))
  const p=ledger.report(params).habits.profile
  assert.equal(p.records.costDay,null);assert.equal(p.records.costSession,null)
  assert.equal(weekAverages(p,'cost')[3*24+10],null);assert.equal(weekAverages(p,'cost')[3*24+11],0)
  assert.equal(p.groups[0].unpriced,1);assert.deepEqual(modelShares(p,'cost').labels,[])
})
test('model mix sums to 100%, groups the tail and limits historical chart size',t=>{
  const {ledger}=setup(t)
  ledger.replace(header,Array.from({length:7},(_,i)=>({...evt(i+1),data:{...evt(1).data,model:'unit'+i}})),0)
  const p=ledger.report({from:'2024-02-29',to:'2026-12-17',profile:'1'}).habits.profile
  const {labels,bands}=modelShares(p,'tokens')
  assert.equal(labels.length,6);assert.equal(labels.at(-1),null)
  assert.ok(bands.length<=42);assert.equal(bands[0].from,'2024-02-29');assert.equal(bands.at(-1).to,range.from)
  assert.equal(bands.at(-1).shares.at(-1),2/7)
  assert.ok(Math.abs(bands.at(-1).shares.reduce((s,v)=>s+v,0)-1)<1e-9)
  assert.ok(bands[0].shares.every(v=>v===0))
})
test('web tool counts are isolated from billing, skip inherited or incomplete calls, and survive rescans exactly once',t=>{
  const {ledger}=setup(t)
  const call=(seq,name)=>({type:'tool/call',seq,time,data:{callId:String(seq),name}})
  const done=seq=>({type:'tool/result',seq:seq+1,time,data:{message:{source:{callId:String(seq)},isError:true}}})
  const events=[call(1,'web_search'),done(1),call(3,'web_fetch'),done(3),done(3),call(5,'web_search')]
  for(let i=0;i<2;i++) ledger.replace({...header,config:{provider:'unit',model:'m'}},events,2)
  const result=ledger.report({...range,provider:'unit'})
  assert.equal(result.total.requests,0)
  assert.deepEqual(result.web.map(r=>[r.tool,r.calls,r.failed]),[['web_fetch',1,1]])
  assert.deepEqual(ledger.report({...range,model:'absent'}).web,[])
})
test('overview keeps historical route choices while filtering trends, calendar, totals and hourly drill-down', async t=>{
  const {ledger}=setup(t)
  const add=(id,model,provider,at)=>ledger.auxiliary({sessionId:'s',requestId:id,model,provider,usage,time:Date.parse(at+'+08:00'),auxKind:'session-title'})
  const model='a+b / v1',provider='tenant & A'
  add('1',model,provider,'2026-12-17T09:30:00')
  add('2',model,provider,'2026-12-17T23:30:00')
  add('3',model,provider,'2026-04-06T11:30:00')
  add('4',model,provider,'2024-04-06T11:30:00')
  add('5',model,'other','2026-12-17T09:30:00')
  add('6','m2',provider,'2026-12-17T10:00:00')
  add('7','old','','2023-01-05T12:00:00')
  ledger.status.updated=Date.now()
  const run=operations(ledger,{})
  const get=async view=>{
    const res={statusCode:200,setHeader(){},end(body){this.data=JSON.parse(body)}}
    await handler(run)({method:'GET',url:'/usage-prism'+reportQuery(view)},res)
    assert.equal(res.statusCode,200);return res.data
  }
  const filters={model,provider},view={...range,to:range.from,year:2026,filters,routes:true}
  const daily=await get(view)
  assert.equal(daily.total.requests,2)
  assert.deepEqual(daily.days.map(d=>[d.date,d.requests]).sort(),[['2026-04-06',1],['2026-12-17',2]])
  assert.equal(daily.previousYear,2024)
  assert.equal(daily.routes.length,4)
  assert.deepEqual(routeOptions(daily.routes,'model',{provider}),[model,'m2'])
  assert.deepEqual(routeOptions(daily.routes,'model',{provider:''}),['old'])
  assert.deepEqual(routeOptions(daily.routes,'provider',filters).sort(),['','other',provider].sort())
  assert.deepEqual(selectRoute(daily.routes,filters,'provider','other'),{provider:'other',model})
  assert.deepEqual(selectRoute(daily.routes,filters,'provider',''),{provider:''})
  assert.deepEqual(selectRoute(daily.routes,filters,'provider',null),{model})
  assert.deepEqual(selectRoute(daily.routes,filters,'model',null),{provider})
  const hour=await get({...view,hour:9})
  assert.equal(hour.total.requests,1);assert.deepEqual(hour.days,daily.days)
  assert.deepEqual(await get({...range,to:range.from,filters,hourly:'trend'}),{hours:daily.hours})
  const absent=await get({...view,filters:{provider:''}})
  assert.equal(absent.total.requests,0);assert.equal(absent.previousYear,2023)
  assert.deepEqual(absent.routes,daily.routes)
  assert.equal((await get({...view,filters:{model}})).total.requests,3)
  assert.equal((await get({...view,filters:{provider}})).total.requests,3)
  assert.equal((await get({...view,filters:{}})).total.requests,4)
})

test('hourly report splits actual component prices, filters by Beijing hour without clipping the heatmap',async t=>{
  const {ledger}=setup(t)
  ledger.save('synthetic',price)
  const at=(seq,h)=>({...evt(seq),time:Date.parse(`2026-12-17T${h}:00:00+08:00`)})
  ledger.replace(header,[at(1,'00'),at(2,'09'),at(3,'23')],0)
  ledger.auxiliary({sessionId:'s1',requestId:'missing',model:'unknown',usage,time})
  const daily=ledger.report(range)
  const hourly=ledger.report({...range,hourly:'1'})
  assert.deepEqual(hourly.total,daily.total)
  assert.equal(hourly.hours.length,4)
  const peak=hourly.hours.find(r=>r.hour===9)
  assert.deepEqual(peak.costs,{input:2,output:0.002,cacheRead:0.004,cacheWrite:0})
  assert.equal(hourly.hours.find(r=>r.hour===10).unpriced,1)
  assert.equal(hourly.hours.find(r=>r.hour===23).cost,1.003)
  const selection=ledger.report({...range,year:2026,hour:'0',provider:'unit',workspace:'/example',scope:'children'})
  assert.equal(selection.days[0].requests,3);assert.equal(selection.total.requests,1)
  assert.equal(selection.habits.requests,1);assert.equal(selection.habits.hours[0],1)
  assert.equal(selection.web,null);assert.equal(selection.sessions[0].cost,1.003)
  assert.throws(()=>ledger.report({...range,hour:24}),/hour/)
  assert.throws(()=>ledger.report({...range,hour:1,to:'2026-12-18'}),/hour/)
  ledger.status.updated=Date.now()
  const run=operations(ledger,{})
  const res={statusCode:200,setHeader(){},end(body){this.data=JSON.parse(body)}}
  await handler(run)({method:'GET',url:'/usage-prism?action=report&from=2026-12-17&hourly=1&hour=9'},res)
  assert.equal(res.statusCode,200);assert.equal(res.data.total.cost,2.006)
  const tool=JSON.parse(await usageTool(run).execute({action:'report',...range,hour:9,hourly:true}))
  assert.deepEqual(tool.hours,res.data.hours)
  await handler(run)({method:'GET',url:'/usage-prism?action=report&from=2026-12-01&to=2026-12-31&hourly=trend'},res)
  assert.deepEqual(res.data,{hours:hourly.hours})
  assert.deepEqual(ledger.report({...range,hourly:'trend',model:'absent'}),{hours:[]})
})
test('717 inherited calls, nested marker, regular resume, late marker and rollback',t=>{
  const {ledger}=setup(t)
  const transcript=Array.from({length:717},(_,i)=>evt(i))
  transcript.splice(20,0,{type:'session/end-seed',data:{inherited:true}})
  ledger.replace(header,transcript,0)
  assert.equal(ledger.report(range).total.requests,697)
  transcript.push({type:'session/end-seed',data:{inherited:true}},evt(719),{type:'session/end-seed',data:{}},evt(721))
  ledger.replace(header,transcript,0)
  assert.equal(ledger.report(range).total.requests,2)
  assert.throws(()=>ledger.replace(header,[evt(1),evt(1)],0))
  assert.equal(ledger.report(range).total.requests,2)
  ledger.replace(header,transcript,transcript.length)
  assert.equal(ledger.report(range).total.requests,0)
})
test('reprice, peak, holiday, timezone, unpriced, model and workspace totals',t=>{
  const {ledger,dir}=setup(t)
  const holiday={...evt(2),time:Date.parse('2026-10-01T09:00:00+08:00')}
  ledger.replace(header,[evt(1),holiday],0)
  assert.equal(ledger.report(range).total.unpriced,1)
  assert.throws(()=>ledger.save('x',{...price,input:-1}))
  ledger.save('synthetic',price)
  const report=ledger.report({...range,year:2026})
  assert.equal(report.days.length,2); assert.equal(report.total.tokens,1000700)
  assert.equal(report.total.cost,2.006); assert.equal(report.sessions[0].parent,'p')
  assert.equal(ledger.report({...range,scope:'children'}).total.requests,1)
  assert.equal(ledger.report({...range,scope:'root'}).total.requests,0)
  assert.equal(report.models[0].cost,report.workspaces[0].cost)
  assert.equal(ledger.report({...range,workspace:'elsewhere'}).total.requests,0)
  assert.equal(dayOf(Date.parse('2026-12-17T16:00Z')),'2026-12-18')
  assert.equal(ledger.report({from:'2026-10-01'}).total.cost,1.003)
  assert.throws(()=>ledger.report({from:'2026-02-30'}))
  const other=new Ledger(dir);try{assert.equal(other.report(range).total.cost,2.006)}finally{other.close()}
})
test('annual navigation skips empty years and respects scope, model and workspace outside the trend range',t=>{
  const {ledger}=setup(t)
  const nav=(year,filter={})=>{
    const {previousYear,nextYear}=ledger.report({...range,year,...filter})
    return [previousYear,nextYear]
  }
  assert.deepEqual(nav(2026),[null,null])
  const at=(seq,iso)=>({...evt(seq),time:Date.parse(iso)})
  ledger.replace(header,[at(1,'2021-12-31T16:00:00Z'),evt(2)],0)
  ledger.replace({id:'other',cwd:'/other'},[at(3,'2024-02-29T01:00:00Z')],0)
  ledger.auxiliary({requestId:'title',time:Date.parse('2025-01-01'),model:'another',usage,auxKind:'session-title'})
  assert.deepEqual(nav(2026),[2025,null])
  assert.deepEqual(nav(2026,{scope:'root'}),[2024,null])
  assert.deepEqual(nav(2026,{scope:'children'}),[2022,null])
  assert.deepEqual(nav(2024,{workspace:'/example'}),[2022,2026])
  assert.deepEqual(nav(2022,{model:'synthetic'}),[null,2024])
  assert.deepEqual(nav(2022,{workspace:'/other',scope:'children'}),[null,null])
})
test('annual daily request counts are independent of tokens, repriced cost and the selected date interval',t=>{
  const {ledger}=setup(t)
  ledger.replace(header,[evt(1),evt(2),{...evt(3),time:Date.parse('2025-12-30')}],0)
  ledger.save('synthetic',price)
  const report=ledger.report({from:'2025-12-30',year:'2026'})
  assert.equal(report.total.requests,1)
  const d=report.days.find(d=>d.date==='2026-12-17')
  assert.deepEqual([d.requests,d.tokens,d.cost],[2,2001400,4.012])
})
test('concurrent scan, incremental changes, failed reads, rebuild and disappearance',async t=>{
  const {ledger}=setup(t); let revision=0,open=0,closed=0,listed=true
  const source={list:async()=>listed?[{header,revision}]:[],open:async(id,mode)=>{
    assert.equal(mode,'read');open++
    return {header,inheritedEventCount:1,read:async()=>{if(revision===2)throw Error('IO');return {events:[evt(1),evt(2),...(revision?[evt(3)]:[])]}},close:async()=>closed++}
  }}
  await Promise.all([ledger.refresh(source),ledger.refresh(source)]);await ledger.refresh(source)
  assert.equal(open,1);assert.equal(ledger.report(range).total.requests,1)
  revision++;await ledger.refresh(source);await ledger.refresh(source,true)
  assert.equal(open,3);revision++;await ledger.refresh(source);assert.equal(closed,4)
  assert.equal(ledger.status.errors,1);listed=false;await ledger.refresh(source)
  assert.equal(ledger.report(range).total.requests,2)
})
test('non-replayable title usage survives rescan, import is idempotent, stream is unmodified',async t=>{
  const {ledger}=setup(t)
  const row={sessionId:'s1',model:'synthetic',time,usage,auxKind:'session-title',requestId:'a1'}
  assert.ok(ledger.auxiliary(row));assert.equal(ledger.auxiliary(row),false)
  ledger.replace(header,[evt(1)],0);assert.equal(ledger.report(range).total.requests,2)
  const chunks=[{type:'usage',usage},{type:'finish'}]
  const next=()=>chunks
  assert.equal(observe(ledger,{sessionId:'s1'},next),chunks)
  assert.equal(observe(ledger,{purpose:'compaction'},next),chunks)
  assert.deepEqual(await Array.fromAsync(observe(ledger,{...row,requestId:'distinct-live-request',purpose:'session-title'},next)),chunks)
  assert.equal(ledger.db.prepare(`SELECT count(*) n FROM requests WHERE kind='title'`).get().n,2)
})
test('price table combines configured and missing models once, with missing first and numeric sorting',()=>{
  const rates={'unit-10':{...price,input:0},'unit-2':{...price,input:5}}
  const missing=['Unit-2','Example','example',' Another ']
  const rows=priceRows(rates,missing)
  assert.deepEqual(rows.map(r=>r.label),['another','example','unit-2','unit-10'])
  assert.equal(rows[0].input,undefined);assert.equal(rows[3].input,0)
  assert.deepEqual(priceRows(rates,missing,{key:'input',ascending:true}).map(r=>r.label),['example','another','unit-10','unit-2'])
  assert.deepEqual(priceRows(rates,[],{key:'input',ascending:false}).map(r=>r.label),['unit-2','unit-10'])
})
test('saving one price row preserves other rates and reprices history, never fills in an empty price',t=>{
  const {ledger}=setup(t)
  const run=operations(ledger,{})
  ledger.replace(header,[evt(1)],0)
  const before=run({action:'prices'})
  const update=priceUpdate(' Synthetic ',{input:'0.5',output:'4',cacheRead:'0.02',cacheWrite:'0',peak:'1'})
  assert.deepEqual(update,{action:'save',model:'synthetic',input:0.5,output:4,cacheRead:0.02,cacheWrite:0,peak:1})
  const {rate}=run(update)
  assert.deepEqual(run({action:'prices'}),{...before,synthetic:rate})
  assert.equal(priceRows(run({action:'prices'}),['Synthetic']).filter(r=>r.label==='synthetic').length,1)
  const cost=ledger.report(range).total.cost
  run(priceUpdate('synthetic',{...rate,input:'1.5'}))
  assert.ok(Math.abs(ledger.report(range).total.cost-cost-1)<1e-9)
  for(const invalid of [{cacheWrite:''},{input:' '},{cacheRead:null},{peak:'0.5'},{output:NaN},{input:-1},{input:1000001}]){
    assert.throws(()=>priceUpdate('synthetic',{...rate,...invalid}),/price/)
  }
  assert.throws(()=>priceUpdate('  ',rate),/model/)
})
test('refresh reuses fresh reports and checks for changes when stale; rebuild forces a scan',()=>{
  const scans=[]
  const ledger={status:{updated:Date.now()},report:()=>null,refresh:(source,force=false)=>scans.push(force)}
  const run=operations(ledger,{})
  run({action:'report'});assert.deepEqual(scans,[])
  ledger.status.updated=0;run({action:'report'});assert.deepEqual(scans,[false])
  ledger.status.updated=Date.now();run({action:'rebuild'});assert.deepEqual(scans,[false,true])
  ledger.status.busy=true;assert.throws(()=>run({action:'rebuild'}),/busy/)
})

test('tool and UI share the same price operation, reject unsafe writes and invalid prices',async t=>{
  const {ledger}=setup(t);const run=operations(ledger,{}), tool=usageTool(run)
  const post=async (args,headers)=>{
    const req={method:'POST',headers,setEncoding(){},async *[Symbol.asyncIterator](){yield JSON.stringify(args)}}
    const res={statusCode:200,setHeader(){},end(body){this.data=JSON.parse(body)}}
    await handler(run)(req,res);return res
  }
  const headers={'content-type':'application/json','x-usage-prism':'1'}
  const args={...price,action:'save'}
  assert.equal((await post(args,{})).statusCode,405)
  const saved=await post(args,headers);assert.equal(saved.statusCode,200)
  assert.deepEqual(JSON.parse(await tool.execute(args)),saved.data)
  assert.equal((await post({...args,peak:0},headers)).data.error,'price')
  await assert.rejects(tool.execute({...args,peak:0}),/price/)
})
