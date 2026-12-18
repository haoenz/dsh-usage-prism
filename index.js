import { homedir } from 'node:os'
import { join } from 'node:path'
import { randomUUID } from 'node:crypto'
import { Ledger } from './ledger.js'

export const inject = ['sessionPersistence','webServer','workspaceRegistry']
export const dataDir = () => join(process.env.DSH_HOME || join(homedir(),'.dsh'),'storages','usage-prism')

export function observe(ledger, options, next) {
  const {purpose, model, provider, sessionId}=options
  const stream=next()
  if ((!purpose && sessionId) || purpose==='compaction') return stream
  const time=Date.now()
  return (async function* () {
    let usage
    for await (const part of stream) {
      if (part.type==='usage') usage=part.usage
      if (part.type==='finish' && usage) {
        try {
          ledger.auxiliary({sessionId,model,provider,usage,time,auxKind:purpose,requestId:randomUUID()})
        } catch { ledger.status.errors++ } // Telemetry must never interrupt generation.
        usage=null
      }
      yield part
    }
  })()
}

export function operations(ledger,source,registry) {
  return (args) => {
    switch(args.action) {
      case 'prices': return Object.fromEntries(ledger.rates)
      case 'save': return ledger.save(args.model,args)
      case 'rebuild': {
        if (ledger.status.busy) throw Error('busy')
        void ledger.refresh(source,true)
        return ledger.status
      }
      case 'today': case 'report': {
        if (Date.now()-ledger.status.updated>12000) void ledger.refresh(source)
        if (args.action==='today') return ledger.report({action:'today'})
        const names=new Map((registry?.list()||[]).map(w=>[w.path,w.title]))
        return ledger.report(args,names)
      }
      default: throw Error('action')
    }
  }
}

export function handler(run) {
  return async (req,res)=>{
    res.setHeader('Content-Type','application/json; charset=utf-8')
    res.setHeader('Cache-Control','no-store')
    try {
      let args
      if (req.method==='GET') {
        args=Object.fromEntries(new URL(req.url,'http://localhost').searchParams)
        if (!['report','today','prices'].includes(args.action)) throw Error('action')
      } else if (req.method==='POST' && req.headers['x-usage-prism']==='1' && req.headers['content-type']==='application/json') {
        let body=''
        req.setEncoding('utf8')
        for await (const chunk of req) { body+=chunk; if (body.length>8192) throw Error('size') }
        args=JSON.parse(body)
      } else { res.statusCode=405; res.end('{}'); return }
      res.end(JSON.stringify(run(args)))
    } catch(e) {
      const known=['busy','range','price','model','year','hour','action','size'].includes(e.message)
      res.statusCode=known?400:500
      res.end(JSON.stringify({error:known?e.message:'internal'}))
    }
  }
}

export function usageTool(run) {
  const fields = ['input','cacheRead','cacheWrite','output','peak']
  return {
    name:'usage_prism',
    description:'Local usage: today, report (from/to YYYY-MM-DD or allTime=true for full history through today, optional model/workspace/provider, hourly buckets, or one Beijing hour 0–23 for a single date), prices, rebuild. Only on explicit request: save one model with all four prices in CNY/M tokens and peak multiplier (1 to disable).',
    parameters:{type:'object',required:['action'],additionalProperties:false,properties:{
      action:{type:'string',enum:['today','report','prices','rebuild','save']},
      allTime:{type:'boolean'},hourly:{type:'boolean'},hour:{type:'integer',minimum:0,maximum:23},
      scope:{type:'string',enum:['all','root','children']},
      ...Object.fromEntries(['from','to','model','workspace','provider'].map(k=>[k,{type:'string'}])),
      ...Object.fromEntries(fields.map(k=>[k,{type:'number'}]))}},
    output:{schema:{type:'string'},render:(_,text)=>[{type:'text',text}]},
    async execute(args) {
      const result=run(args)
      if(args.action==='report') {
        if(result.hours) { result.hoursCount=result.hours.length; result.hours=result.hours.slice(0,24) }
        for(const key of ['sessions','models','workspaces','providers','days']) {
          result[key+'Count']=result[key].length; result[key]=result[key].slice(0,20)
        }
      }
      return JSON.stringify(result)
    }
  }
}

export function apply(ctx) {
  const ledger=new Ledger(dataDir())
  const source=ctx.sessionPersistence
  const run=operations(ledger,source,ctx.workspaceRegistry)
  ctx.effect(()=>()=>ledger.close(),'usage-prism: database')
  ctx.effect(()=>ctx.webServer.register({kind:'exact',auth:'required',path:'/usage-prism',handler:handler(run)}),'usage-prism: API')
  ctx.inject(['tools'],c=>{ c.effect(()=>c.tools.register(usageTool(run)),'usage-prism: tool') })
  ctx.inject(['llm'],c=>{ c.on('llm/stream',(options,next)=>observe(ledger,options,next)) })
  void ledger.refresh(source)
}
