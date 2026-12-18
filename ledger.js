import { DatabaseSync } from 'node:sqlite'
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { stat } from 'node:fs/promises'
import { randomUUID } from 'node:crypto'
import { setImmediate as yieldLoop } from 'node:timers/promises'
import { extract } from './events.js'
import { habitProfile } from './habit-profile.js'

const fields = ['input', 'cacheRead', 'cacheWrite', 'output']
export const dayOf = time => new Date(time + 8 * 3600000).toISOString().slice(0, 10)
function atPeak(time) {
  const date = new Date(time + 8 * 3600000)
  const h = date.getUTCHours(), d = date.getUTCDay()
  return Number(d >= 1 && d <= 5 && ((h >= 9 && h < 12) || (h >= 14 && h < 18)))
}
function validDate(s) {
  return typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && Number.isFinite(Date.parse(s)) && dayOf(Date.parse(s)) === s
}
function normalize(model, rate) {
  if (typeof model !== 'string' || !model.trim() || model.length > 200 || /[\x00-\x1f]/.test(model)) throw Error('model')
  const out = {}
  for (const k of [...fields, 'peak']) {
    const v = rate?.[k]
    if (!Number.isFinite(v) || v < (k === 'peak' ? 1 : 0) || v > 1000000) throw Error('price')
    out[k] = v
  }
  return [model.trim().toLowerCase(), out]
}
function sum() { return {requests:0, tokens:0, input:0, output:0, cacheRead:0, cacheWrite:0, cost:0, generated:0, ms:0, unpriced:0} }
const hourSQL='(CAST(r.time/3600000 AS INTEGER)+8)%24'
function trendSum(date) {
  return {date,...sum(),costs:{input:0,output:0,cacheRead:0,cacheWrite:0}}
}
function addTrend(bucket,row,amount,rate,multiplier) {
  add(bucket,row,amount)
  if (rate) for (const k of fields) bucket.costs[k]+=row[k]*rate[k]*multiplier/1e6
}
function add(dest, row, amount) {
  for (const k of fields) { dest[k] += row[k]; dest.tokens += row[k] }
  dest.requests += row.requests
  dest.cost += amount ?? 0
  if (amount == null) dest.unpriced += row.requests
  dest.generated += row.generated
  dest.ms += row.ms
}
function group(map, key, label, row, amount, detail = '') {
  if (!map.has(key)) map.set(key, {key, label, detail, ...sum()})
  add(map.get(key), row, amount)
}
const sorted = map => [...map.values()].sort((a,b) => b.cost-a.cost || b.tokens-a.tokens)
function workspaceTitle(path, names) {
  return names.get(path) || path.split(/[\\/]/).filter(Boolean).at(-1) || ''
}

export function activeStreak(days, now=Date.now()) {
  const active=new Set(days)
  const end=active.has(dayOf(now)) ? now : now-86400000
  let streak=0
  while(active.has(dayOf(end-streak*86400000))) streak++
  return streak
}

function amountOf(row,rate,multiplier) {
  return rate?fields.reduce((s,k)=>s+row[k]*rate[k],0)*multiplier/1e6:null
}

function habitsOf(db,source,params,from,to,rates,holidays,expanded) {
  const completed="kind IN ('request','compaction')"
  const active=db.prepare(`SELECT DISTINCT day FROM requests WHERE ${completed}`).all().map(r=>r.day)
  const hours=Array(24).fill(0), models=new Map()
  let requests=0, children=0, weekdays=0, eligible=0, peak=0
  const extra=expanded?`session, CAST(r.time/600000 AS INTEGER)%6 AS block,
    SUM(input) input,SUM(output) output,SUM(cacheRead) cacheRead,SUM(cacheWrite) cacheWrite,`:''
  const rows=db.prepare(`SELECT day, ${hourSQL} AS hour, model, peak, ${extra}
    COUNT(*) AS n, SUM(session IN (SELECT session FROM subagents)) AS children
    ${source} AND ${completed} AND day BETWEEN ? AND ? GROUP BY day,hour,model,peak
    ${expanded?',block,session ORDER BY day,hour,block,session,model':''}`).all(...params,from,to)
  for (const r of rows) {
    requests+=r.n; children+=r.children; hours[r.hour]+=r.n
    models.set(r.model,(models.get(r.model)||0)+r.n)
    const day=new Date(r.day).getUTCDay()
    if (day>0 && day<6) weekdays+=r.n
    if (rates.get(r.model.toLowerCase())?.peak>1) {
      eligible+=r.n
      if (r.peak && !holidays.has(r.day)) peak+=r.n
    }
  }
  // Rolling three-hour windows can span midnight. Ties go to the earliest start.
  const windows=hours.map((n,i)=>n+hours[(i+1)%24]+hours[(i+2)%24])
  const best=Math.max(...windows)
  const profile=expanded?habitProfile(rows,from,to,r=>{
    const rate=rates.get(r.model.toLowerCase())
    return amountOf(r,rate,r.peak&&!holidays.has(r.day)?rate?.peak:1)
  }):undefined
  return {...(expanded?{profile}:{}),streak:activeStreak(active),hours,requests,children,weekdays,eligible,peak,
    start:requests?windows.indexOf(best):null,best,model:[...models].sort((a,b)=>b[1]-a[1])[0]?.[0]??null}
}

export function auxiliaryKind(purpose) {
  if (purpose==='session-title') return 'title'
  return ['auto-review','timeline-report','translation'].includes(purpose) ? purpose : 'aux'
}
// Persist only verified file identities across restarts: service revision tokens are process-local.
async function fingerprint(snapshot) {
  if (snapshot.location?.kind !== 'jsonl') return ''
  const f = await stat(snapshot.location.path, {bigint:true})
  if (Number(f.size) !== snapshot.sizeBytes) return ''
  return `2:${f.dev}:${f.ino}:${f.size}:${f.mtimeNs}:${f.ctimeNs}`
}

export class Ledger {
  revisions = new Map()
  status = {busy:false, done:0, total:0, errors:0, updated:0}
  controller = new AbortController()
  constructor(dir) {
    mkdirSync(dir, {recursive:true, mode:0o700})
    this.file = join(dir,'pricing.json')
    try { writeFileSync(this.file, readFileSync(new URL('./prices.json', import.meta.url)), {flag:'wx', mode:0o600}) }
    catch (e) { if (e.code !== 'EEXIST') throw e }
    const config = JSON.parse(readFileSync(this.file, 'utf8'))
    this.holidays = new Set(config.holidays)
    this.rates = new Map(Object.entries(config.rates).map(([key,v])=>normalize(key,v)))
    this.db = new DatabaseSync(join(dir,'usage.sqlite'))
    this.db.exec(`PRAGMA busy_timeout=3000; PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON;
      CREATE TABLE IF NOT EXISTS sessions(id TEXT PRIMARY KEY, workspace TEXT, title TEXT, parent TEXT, stamp TEXT);
      CREATE TABLE IF NOT EXISTS requests(
        session TEXT REFERENCES sessions(id), seq TEXT, time INTEGER, day TEXT, peak INTEGER,
        provider TEXT, model TEXT, kind TEXT, input INTEGER, cacheRead INTEGER, cacheWrite INTEGER, output INTEGER,
        latency INTEGER, firstToken INTEGER, PRIMARY KEY(session,seq)) WITHOUT ROWID;
      CREATE INDEX IF NOT EXISTS by_day ON requests(day);
      CREATE TABLE IF NOT EXISTS subagents(session TEXT PRIMARY KEY REFERENCES sessions(id));
      CREATE TABLE IF NOT EXISTS web_calls(session TEXT REFERENCES sessions(id), seq TEXT, day TEXT,
        model TEXT, provider TEXT, tool TEXT, failed INTEGER, PRIMARY KEY(session,seq)) WITHOUT ROWID;
      CREATE TABLE IF NOT EXISTS metadata(key TEXT PRIMARY KEY, value INTEGER);`)
    this.db.prepare('INSERT OR IGNORE INTO metadata VALUES(?,?)').run('auxImportBefore',Date.now())
    this.session = this.db.prepare(`INSERT INTO sessions VALUES (?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET
      workspace=excluded.workspace,title=excluded.title,parent=excluded.parent,stamp=excluded.stamp`)
    this.remove = this.db.prepare("DELETE FROM requests WHERE session=? AND seq NOT LIKE 'aux:%'")
    this.put = this.db.prepare('INSERT INTO requests VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)')
    this.known = this.db.prepare('SELECT stamp FROM sessions WHERE id=?')
    this.clearWeb = this.db.prepare('DELETE FROM web_calls WHERE session=?')
    this.web = this.db.prepare('INSERT INTO web_calls VALUES(?,?,?,?,?,?,?)')
    this.markAgent = this.db.prepare('INSERT OR IGNORE INTO subagents VALUES(?)')
    this.clearAgent = this.db.prepare('DELETE FROM subagents WHERE session=?')
  }
  save(model, rate) {
    const [id, value] = normalize(model,rate)
    const next = new Map(this.rates).set(id,value)
    const tmp = `${this.file}.${randomUUID()}.tmp`
    writeFileSync(tmp,JSON.stringify({holidays:[...this.holidays], rates:Object.fromEntries(next)},null,2)+'\n',{mode:0o600,flag:'wx'})
    renameSync(tmp,this.file)
    this.rates = next
    return {model:id,rate:value}
  }
  // Only live, non-replayable calls use this namespace. A rescan must retain them.
  auxiliary({sessionId,requestId,time,model,provider,usage,auxKind}) {
    if (!requestId || !Number.isSafeInteger(time) || typeof model!=='string' || !usage) return false
    const counts=fields.map(k=>usage[k+'Tokens'] ?? 0)
    if (!counts.every(n=>Number.isSafeInteger(n)&&n>=0) || !counts.some(Boolean)) return false
    const id=sessionId || 'unlinked'
    this.db.prepare("INSERT OR IGNORE INTO sessions VALUES (?,'','','','')").run(id)
    return this.db.prepare('INSERT OR IGNORE INTO requests VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)').run(
      id,'aux:'+requestId,time,dayOf(time),atPeak(time),provider || '',model,
      auxiliaryKind(auxKind),...counts,null,null).changes>0
  }
  replace(header, events, inherited, stamp='') {
    const {rows,title,webCalls} = extract(events,header,inherited)
    const parent = header.parentSession
    this.db.exec('BEGIN IMMEDIATE')
    try {
      this.session.run(header.id,header.cwd ?? '',title || '',typeof parent==='string'?parent:parent?.id ?? parent?.sessionId ?? '',stamp)
      this.remove.run(header.id)
      if (header.origin==='subagent') this.markAgent.run(header.id)
      else this.clearAgent.run(header.id)
      this.clearWeb.run(header.id)
      for (const r of webCalls) this.web.run(header.id,r.seq,dayOf(r.time),r.model,r.provider,r.tool,Number(r.failed))
      for (const r of rows) this.put.run(header.id,r.seq,r.time,dayOf(r.time),atPeak(r.time),r.provider,r.model,r.failed?'attempt':r.category||r.kind,
        r.input,r.cacheRead,r.cacheWrite,r.output,r.latencyMs ?? null,r.firstTokenMs ?? null)
      this.db.exec('COMMIT')
    } catch (e) { this.db.exec('ROLLBACK'); throw e }
  }
  // Rebuild only changed sessions, atomically. Missing logs never erase recorded usage.
  refresh(source, force=false) {
    if (this.pending) return this.pending
    const {signal} = this.controller
    const state = this.status = {...this.status,busy:true,done:0,total:0,errors:0}
    this.pending = this.scan(source,force,state,signal).catch(() => { if (!signal.aborted) state.errors++ })
      .finally(()=>{ state.busy=false; this.pending=null })
    return this.pending
  }
  async scan(source,force,state,signal) {
    const snapshots = [...await source.list({signal})].sort((a,b)=>b.header.createdAt-a.header.createdAt)
    state.total=snapshots.length
    for (const snap of snapshots) {
      signal.throwIfAborted()
      const {id} = snap.header
      try {
        if (!force && this.revisions.has(id) && this.revisions.get(id)===snap.revision) continue
        if (snap.formatStatus==='migration-required') throw Error('needs migration')
        const stamp=await fingerprint(snap)
        signal.throwIfAborted()
        if (force || !stamp || this.known.get(id)?.stamp !== stamp) {
          await yieldLoop()
          const handle=await source.open(id,'read',{signal})
          try {
            const {events}=await handle.read(0,undefined,{signal})
            signal.throwIfAborted()
            this.replace(handle.header,events,handle.inheritedEventCount,stamp)
          } finally { await handle.close() }
        }
        this.revisions.set(id,snap.revision)
      } catch (e) { if (signal.aborted) throw e; state.errors++ }
      finally { state.done++ }
    }
    state.updated=Date.now()
  }
  close() { this.controller.abort(); this.db.close() }
  report({from,to,allTime,year,model,workspace,provider,scope,action,hourly,hour,routes,profile,session}={},names=new Map()) {
    const history=allTime===true || allTime==='1'
    if(history && (from!==undefined || to!==undefined || hour!=null)) throw Error('range')
    if(from===undefined) from=dayOf(Date.now())
    if(to===undefined) to=from
    if (!validDate(from)||!validDate(to)||from>to||Date.parse(to)-Date.parse(from)>3660*86400000) throw Error('range')
    if (year && !/^\d{4}$/.test(year)) throw Error('year')
    if (hour!=null && (from!==to || !/^(?:[0-9]|1[0-9]|2[0-3])$/.test(hour))) throw Error('hour')
    const trendOnly=hourly==='trend' && !year && hour==null
    const byHour=trendOnly || hourly==='1' || hourly===true || hour!=null
    let filters='JOIN sessions ON sessions.id=r.session WHERE 1=1'
    const params=[]
    if (scope==='children') filters+=" AND parent<>''"
    if (scope==='root') filters+=" AND parent='' AND session<>'unlinked'"
    if (model) { filters+=' AND model=?'; params.push(model) }
    if (workspace) { filters+=' AND workspace=?'; params.push(workspace) }
    if (provider!=null) { filters+=' AND provider=?'; params.push(provider) }
    if (session) { filters+=' AND r.session=?'; params.push(session) }
    const source=`FROM requests r ${filters}`
    if(history) {
      // Resolve on every refresh so imported history and changed filters take effect.
      from=this.db.prepare(`SELECT day ${source} AND day<=? ORDER BY day LIMIT 1`).get(...params,to)?.day??to
    }
    const start=year?`${year}-01-01`:from, end=year?`${year}-12-31`:to
    // Seek to the closest matching day outside the displayed year, independent of the trend range.
    const adjacentYear=(edge,order,boundary)=>{
      const row=this.db.prepare(`SELECT day ${source} AND day ${edge} ? ORDER BY day ${order} LIMIT 1`).get(...params,boundary)
      return row ? Number(row.day.slice(0,4)) : null
    }
    const navigation=year ? {previousYear:adjacentYear('<','DESC',start),nextYear:adjacentYear('>','ASC',end)} : {}
    // A long hourly trend needs per-model pricing, not a session breakdown or a second habits scan.
    const dimensions=trendOnly?'':'session,kind,provider,'
    const details=trendOnly?'':'workspace,title,parent,'
    const rows=this.db.prepare(`SELECT day,peak,model,${dimensions}${details}
      ${byHour?`CASE WHEN day BETWEEN ? AND ? THEN ${hourSQL} ELSE -1 END`:'-1'} AS slot,
      COUNT(*) requests,SUM(input) input,SUM(output) output,SUM(cacheRead) cacheRead,SUM(cacheWrite) cacheWrite,
      SUM(CASE WHEN latency>firstToken THEN output ELSE 0 END) generated,
      SUM(CASE WHEN latency>firstToken THEN latency-firstToken ELSE 0 END) ms
      ${source} AND (day BETWEEN ? AND ? OR day BETWEEN ? AND ?)
      GROUP BY day,peak,model,${dimensions}slot`).all(...(byHour?[from,to]:[]),...params,from,to,start,end)
    const hours=new Map()
    const days=new Map(),models=new Map(),spaces=new Map(),sessions=new Map(),kinds=new Map(),missing=new Set()
    const providers=new Map(), overhead=new Map(), overheadTotal=sum()
    const total=sum()
    for(const r of rows) {
      const rate=this.rates.get(r.model.toLowerCase())
      const multiplier=r.peak && !this.holidays.has(r.day)?rate?.peak:1
      const amount=amountOf(r,rate,multiplier)
      if(!trendOnly) {
        if (!days.has(r.day)) days.set(r.day,trendSum(r.day))
        addTrend(days.get(r.day),r,amount,rate,multiplier)
      }
      if (r.day<from || r.day>to) continue
      if (byHour) {
        const key=r.day+':'+r.slot
        if (!hours.has(key)) hours.set(key,{...trendSum(r.day),hour:r.slot})
        addTrend(hours.get(key),r,amount,rate,multiplier)
        if (trendOnly || (hour!=null && r.slot!==Number(hour))) continue
      }
      if (!rate) missing.add(r.model)
      add(total,r,amount)
      group(models,r.model,r.model,r,amount)
      group(providers,r.provider,r.provider,r,amount)
      const name=workspaceTitle(r.workspace,names)
      group(spaces,r.workspace,name,r,amount)
      group(sessions,r.session,r.title||r.session,r,amount,name)
      sessions.get(r.session).parent=r.parent
      const kind=r.kind==='attempt'?'request':r.kind
      const auxiliary=kind!=='request' && kind!=='compaction'
      const category=auxiliary && kind!=='title'?'aux':kind
      group(kinds,category,category,r,amount)
      if (auxiliary) {
        add(overheadTotal,r,amount)
        group(overhead,kind,kind,r,amount)
        const item=overhead.get(kind)
        item.models??=new Map()
        group(item.models,r.model,r.model,r,amount)
      }
    }
    if (trendOnly) return {hours:[...hours.values()]}
    if (action==='today') return {total,status:{...this.status}}
    // Tool counts are day-only. Never pass a whole day off as a selected hour.
    const web=hour!=null?null:this.db.prepare(`SELECT tool,COUNT(*) calls,SUM(failed) failed FROM web_calls r
      ${filters} AND day BETWEEN ? AND ? GROUP BY tool`).all(...params,from,to)
    const habits=habitsOf(this.db,hour==null?source:`${source} AND ${hourSQL}=?`,
      hour==null?params:[...params,Number(hour)],from,to,this.rates,this.holidays,profile==='1')
    // A date or an active selection must not remove other historical routes from the pickers.
    const choices=routes==='1'?{routes:this.db.prepare('SELECT DISTINCT model,provider FROM requests').all()}:{}
    return {from,to,total,...navigation,...choices,days:[...days.values()],models:sorted(models),workspaces:sorted(spaces),
      ...(byHour?{hours:[...hours.values()]}:{}),
      providers:sorted(providers),habits,web,overheadTotal,overhead:sorted(overhead).map(r=>({...r,models:sorted(r.models)})),
      sessions:sorted(sessions),kinds:sorted(kinds),missing:[...missing],status:{...this.status}}
  }
}
