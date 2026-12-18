import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,writeFileSync,readFileSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join,dirname,basename} from 'node:path'
import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {Ledger} from '../src/server/ledger.js'
test('import only historical auxiliary calls, never rewrite source or duplicate real-time rows',t=>{
  const dir=mkdtempSync(join(tmpdir(),'insights-bridge-'))
  t.after(()=>{assert.equal(dirname(dir),tmpdir());assert.match(basename(dir),/^insights-bridge-/);rmSync(dir,{recursive:true})})
  const first=new Ledger(join(dir,'storages','usage-prism'))
  const {value:limit}=first.db.prepare('SELECT value FROM metadata WHERE key=?').get('auxImportBefore')
  first.close()
  const row={sessionId:'one',time:limit-1000,kind:'aux',auxKind:'session-title',model:'deepseek-flash',requestId:'foo',usage:{inputTokens:50,outputTokens:10}}
  const file=join(dir,'usage-2026-12-17.jsonl')
  const body=[row,row,{...row,kind:'compaction',requestId:'skip'}, {...row,time:limit,requestId:'late'}, {...row,kind:undefined,requestId:'chat'}].map(x=>JSON.stringify(x)).join('\n')+'\n{malformed'
  writeFileSync(file,body)
  const run=()=>execFileSync(process.execPath,[fileURLToPath(new URL('../scripts/import-aux.js',import.meta.url)),dir],{env:{...process.env,DSH_HOME:dir},timeout:10000,encoding:'utf8'})
  assert.match(run(),/added: 1, invalid: 1/);assert.match(run(),/added: 0, invalid: 1/)
  const restored=new Ledger(join(dir,'storages','usage-prism'))
  try { restored.db.exec("UPDATE requests SET kind='aux'") } finally { restored.close() }
  assert.match(run(),/added: 0, invalid: 1, classified: 1/)
  assert.match(run(),/added: 0, invalid: 1, classified: 0/)
  assert.equal(readFileSync(file,'utf8'),body)
})
