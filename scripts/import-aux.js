// Optional, one-time local bridge. Never read a prompt or import conversational rows.
import { createReadStream } from 'node:fs'
import { readdir } from 'node:fs/promises'
import { createInterface } from 'node:readline'
import { join } from 'node:path'
import { Ledger, auxiliaryKind } from '../src/server/ledger.js'
import { dataDir } from '../src/server/index.js'
const dir=process.argv[2]
if (!dir) throw Error('Expected path to legacy daily files')
const files=(await readdir(dir)).filter(f=>/^usage-\d{4}-\d{2}-\d{2}\.jsonl$/.test(f))
const ledger=new Ledger(dataDir())
let added=0, invalid=0, classified=0
const classify=ledger.db.prepare("UPDATE requests SET kind=? WHERE kind='aux' AND session=? AND seq=? AND time=? AND model=?")
try {
  const key='auxImportBefore'
  const {value:cutoff}=ledger.db.prepare('SELECT value FROM metadata WHERE key=?').get(key)
  for(const file of files) {
    for await (const line of createInterface({input:createReadStream(join(dir,file)),crlfDelay:Infinity})) {
      if(!line.trim()) continue
      let r
      try {r=JSON.parse(line)} catch {invalid++; continue}
      if(r.kind!=='aux' || !(r.time<cutoff) || !r.requestId || !r.model) continue
      if(ledger.auxiliary(r)) added++
      else if(auxiliaryKind(r.auxKind)!=='aux') {
        classified+=classify.run(auxiliaryKind(r.auxKind),r.sessionId||'unlinked','aux:'+r.requestId,r.time,r.model).changes
      }
    }
  }
  console.log({days:files.length,added,invalid,classified})
} finally {ledger.close()}
