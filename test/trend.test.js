import { test } from 'node:test'
import assert from 'node:assert/strict'
import { periodRange, reportQuery } from '../src/client/dashboard.js'
import { trendParts, trendTipPosition, trendAxes, linePath, trendIndex, trendWindow, trendSeries, trendSettings, updateTrend, resolveGrain, legendHidden } from '../src/client/trend.js'

test('empty parts stay hidden across the range without trapping manual legend selection',()=>{
  const rows=[{input:5,cacheRead:0},{input:0,cacheRead:20,cacheWrite:0}]
  const {available,hidden}=trendParts(rows,['cacheWrite'])
  assert.deepEqual(available,['input','cacheRead']);assert.deepEqual(hidden,[])
  const solo=legendHidden(hidden,'input',true,available)
  assert.deepEqual(solo,['cacheRead']);assert.deepEqual(legendHidden(solo,'input',true,available),[])
  assert.deepEqual(legendHidden(solo,'input',false,available),[])
  assert.deepEqual(trendParts([rows[1]],solo),{available:['cacheRead'],hidden:[]})
  assert.ok(trendParts([...rows,{cacheWrite:1}],[]).available.includes('cacheWrite'))
  assert.deepEqual(trendParts([],[]),{available:[],hidden:[]})
})

test('floating details switch sides and stay inside the plot on wide and narrow screens',()=>{
  for(const w of [244,284,360,540,720,1040]) {
    for(const x of [0,w/4,w/2,w/2+1,w*0.75,w]) {
      const {left,width}=trendTipPosition(x,w)
      assert.ok(left>=0 && left+width<=w)
      if(w>=600) assert.ok(x<=w/2?left>=x+16:left+width<=x-16)
    }
  }
})

test('defaults, persisted options and colliding axes never leave a blank or duplicated chart',()=>{
  const defaults=trendSettings()
  assert.deepEqual(defaults,{bars:'tokens',line:'cost',grain:'auto',cumulative:false,hidden:[]})
  assert.equal(resolveGrain('2026-12-18','2026-12-18','auto'),'hour')
  assert.equal(resolveGrain('2026-11-19','2026-12-18','auto'),'day')
  assert.equal(resolveGrain('2026-11-19','2026-12-18','week'),'week')
  const swapped=updateTrend(defaults,'bars','cost')
  assert.deepEqual(swapped,{...defaults,bars:'cost',line:'tokens'})
  const saved={bars:'off',line:'hit',grain:'hour',cumulative:true,hidden:['input']}
  assert.deepEqual(trendSettings(JSON.parse(JSON.stringify(saved))),saved)
  for (const bars of ['tokens','cost','requests','off']) for(const line of ['tokens','cost','requests','off','hit','speed']) {
    const s=trendSettings({bars,line})
    assert.notEqual(s.bars,s.line)
    for(const key of ['bars','line']) {
      const next=updateTrend(s,key,'off')
      assert.equal(next[key],'off'); assert.notEqual(next.bars,next.line)
    }
  }
})
test('weekly and monthly partial bins ignore annual data outside the filter; use weighted ratios',()=>{
  const rows=[{date:'2024-02-27',requests:9},{date:'2024-02-29',requests:1,cacheRead:90,input:10,generated:5,ms:100},
    {date:'2024-03-01',requests:1,input:200,cacheWrite:60,generated:25,ms:900},{date:'2024-03-07',requests:10}]
  const week=trendWindow(rows,'2024-02-28','2024-03-04','week').buckets
  assert.deepEqual(week.map(r=>[r.from,r.to,r.requests]),[['2024-02-28','2024-03-03',2],['2024-03-04','2024-03-04',0]])
  assert.equal(week[0].hit,25);assert.equal(week[0].speed,30)
  assert.equal(week[1].hit,null);assert.equal(week[1].speed,null)
  const months=trendWindow(rows,'2024-02-28','2024-03-04','month').buckets
  assert.deepEqual(months.map(r=>[r.to,r.requests]),[['2024-02-29',1],['2024-03-04',1]])
})
test('hourly selection includes all dates, empty hours, leap days and midnight exactly once',()=>{
  const rows=[{date:'2026-12-01',hour:23,requests:2},{date:'2026-12-02',hour:0,requests:3}]
  const {buckets}=trendWindow(rows,'2026-12-01','2026-12-30','hour')
  assert.equal(buckets.length,720);assert.equal(buckets[23].requests,2);assert.equal(buckets[24].requests,3)
  assert.equal(buckets[0].hour,0);assert.equal(buckets.at(-1).title,'2026-12-30 · 23:00–24:00')
  assert.equal(trendWindow([],'2024-02-27','2024-03-02','hour').buckets.length,120)
  assert.equal(trendWindow([],'2024-01-01','2024-12-31','day').buckets.length,366)
  assert.equal(trendWindow([],'2024-01-01','2025-12-31','week').buckets.length,105)
})
test('hide, isolate, restore and rescale do not change the opposite axis or actual totals',()=>{
  const rows=[{date:'2026-12-01',requests:4,tokens:1000,input:25,output:15,cacheRead:955,cacheWrite:5,cost:6,costs:{input:1,output:2,cacheRead:1,cacheWrite:2}}]
  const {buckets}=trendWindow(rows,'2026-12-01','2026-12-01','day')
  const all=trendSettings(), hidden=legendHidden([],'cacheRead',false)
  const full=trendSeries(buckets,all), reduced=trendSeries(buckets,{...all,hidden})
  assert.equal(reduced.points[0].height,45);assert.ok(reduced.left<full.left)
  assert.equal(reduced.right,full.right);assert.equal(reduced.points[0].dot,6)
  const solo=legendHidden(hidden,'output',true)
  assert.deepEqual(legendHidden(solo,'output',true),[])
  assert.deepEqual(trendSeries(buckets,{bars:'cost',line:'tokens',hidden:solo}).points[0],{stack:[2],height:2,dot:1000})
  assert.equal(trendSeries(buckets,{bars:'requests',line:'hit',hidden}).right,100)
  assert.equal(trendSeries(buckets,{bars:'off',line:'speed',hidden}).points[0].dot,null)
  assert.equal(trendSeries([{...buckets[0],unpriced:4}],all).points[0].dot,null)
})
test('dense charts preserve user choices and always have a line, even with the right axis disabled',()=>{
  const preset=trendSettings()
  assert.deepEqual(trendAxes(preset,720,1100),{bars:'off',line:'cost',dense:true})
  assert.deepEqual(trendAxes(preset,24,1100),{bars:'tokens',line:'cost',dense:false})
  const barOnly=trendSettings({line:'off',bars:'requests'})
  assert.equal(trendAxes(barOnly,168,350).line,'requests')
  assert.equal(trendAxes({...barOnly,cumulative:true},24,880).line,'requests')
  assert.equal(trendAxes(barOnly,24,880).line,'off')
  assert.deepEqual([0,0.5,1].map(f=>trendIndex(f,720)),[0,360,719])
})
test('cumulative line starts at the selected boundary; rates use running denominators and bars stay local',()=>{
  const rows=[{date:'2026-11-30',tokens:999},{date:'2026-12-01',hour:0,requests:1,input:10,cacheRead:90,tokens:100,generated:5,ms:100,cost:1},
    {date:'2026-12-03',hour:23,requests:3,tokens:260,input:200,cacheWrite:60,generated:25,ms:900,cost:3}]
  const {buckets}=trendWindow(rows,'2026-12-01','2026-12-03','hour')
  const line=k=>trendSeries(buckets,{bars:'requests',hidden:[],line:k,cumulative:true}).points
  const tokens=line('tokens')
  assert.equal(tokens[0].dot,100);assert.equal(tokens[70].dot,100);assert.equal(tokens[71].dot,360)
  assert.equal(tokens[71].height,3);assert.equal(line('requests').at(-1).dot,4)
  assert.equal(line('hit')[0].dot,90);assert.equal(line('hit').at(-1).dot,25)
  assert.equal(line('speed').at(-1).dot,30);assert.equal(line('cost').at(-1).dot,4)
  buckets[0].unpriced=1;buckets[0].cost=0
  assert.equal(line('cost')[1].dot,null);assert.equal(line('cost').at(-1).dot,3);assert.ok(line('cost').at(-1).partial)
})
test('smooth curves interpolate every sample with horizontal extrema and no false reversals',()=>{
  for(const values of [[1,9,2,8,1],[0,0.1,9,9.5,10],[10,9.5,9,0.1,0]]) {
    const path=linePath(values.map(dot=>({dot})),0,12,0,100,10)
    const [start,...segments]=path.trim().split(' C')
    assert.equal(start,'M6.00 '+(100-values[0]*10).toFixed(2))
    assert.equal(segments.length,values.length-1)
    let previous
    segments.forEach((segment,i)=>{
      const [x1,y1,x2,y2,x,y]=segment.split(' ').map(Number)
      const a=100-values[i]*10,b=100-values[i+1]*10
      assert.deepEqual([x1,x2,x,y],[10+12*i,14+12*i,18+12*i,b])
      for(const v of [y1,y2]) assert.ok(v>=Math.min(a,b) && v<=Math.max(a,b))
      if(i) {
        assert.ok(Math.abs((a-previous)-(y1-a))<0.011)
        if((values[i]-values[i-1])*(values[i+1]-values[i])<0) assert.equal(y1,a)
      }
      previous=y2
    })
  }
})
test('flat spans, gaps, isolated points and two-point runs retain their geometry',()=>{
  const dots=[0,2,2,5,null,3,null,1,2].map(dot=>({dot}))
  const runs=linePath(dots,0,10,0,50,5).trim().split(' M')
  assert.equal(runs.length,3)
  assert.ok(runs[0].includes(' L25.00 30.00 C'))
  assert.equal(runs[1],'55.00 20.00h0.01')
  assert.equal(runs[2],'75.00 40.00 L85.00 30.00')
  assert.equal(linePath([{dot:null}],0,10,0,50,5),'')
})
test('subpixel path preserves spikes, gaps and endpoints while bounding flat runs',()=>{
  const dots=Array.from({length:10000},()=>({dot:1}))
  dots[40]={dot:100};dots[44]={dot:0};dots[50]={dot:null}
  const path=linePath(dots,0,0.01,0,100,100)
  assert.ok(path.includes('0.41 0.00'));assert.ok(path.includes('0.45 100.00'))
  assert.equal(path.match(/M/g).length,2);assert.ok(path.length<6000)
})
test('all dates sends a dynamic range for reports and hourly charts without changing other presets',()=>{
  const today='2026-01-03',filters={scope:'root'}
  const all=periodRange('allTime',today)
  assert.deepEqual(all,{allTime:true})
  const params=o=>Object.fromEntries(new URLSearchParams(reportQuery({...all,filters,...o})))
  assert.deepEqual(params({year:2025}),{action:'report',allTime:'1',year:'2025',scope:'root'})
  assert.deepEqual(params({from:'2024-01-01',to:today,hourly:'trend'}),{action:'report',allTime:'1',scope:'root',hourly:'trend'})
  for(const [period,from] of Object.entries({today,week:'2025-12-28',month:'2025-12-05',year:'2026-01-01',custom:'2023-03-15'})) {
    assert.deepEqual(periodRange(period,today,['2023-03-15',today]),{from,to:today})
  }
})
test('chart settings cannot alter the main report; local hours inherit only active filters',()=>{
  const filters={scope:'children',model:'a + b'}
  const view={from:'2026-12-01',to:'2026-12-17',year:2026,filters,hour:null}
  const query=reportQuery(view)
  for(const grain of ['auto','hour','day','week','month']) assert.equal(reportQuery({...view,grain,bars:'cost',hidden:['input']}),query)
  assert.equal(new URLSearchParams(query).has('hourly'),false)
  const local=reportQuery({from:view.from,to:view.to,filters,hourly:'trend'})
  assert.deepEqual(Object.fromEntries(new URLSearchParams(local)),{action:'report',from:view.from,to:view.to,...filters,hourly:'trend'})
  const midnight=new URLSearchParams(reportQuery({...view,to:view.from,hour:0}))
  assert.equal(midnight.get('hour'),'0');assert.equal(midnight.get('hourly'),'1')
})
