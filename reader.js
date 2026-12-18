import { Worker, workerData, parentPort, isMainThread } from 'node:worker_threads'
import { DatabaseSync } from 'node:sqlite'
import { Reports } from './reports.js'

// One read-only SQLite connection per plugin. All statements for a report see the same snapshot.
if (!isMainThread && workerData?.usagePrismReader) {
  const db = new DatabaseSync(workerData.path, { readOnly: true })
  db.exec('PRAGMA busy_timeout=3000')
  const reports = new Reports(db)
  parentPort.on('message', ({ id, args, names, context }) => {
    try {
      db.exec('BEGIN')
      const result = reports.report(args, names, context)
      db.exec('COMMIT')
      parentPort.postMessage({ id, result })
    } catch (e) {
      try {
        db.exec('ROLLBACK')
      } catch {}
      parentPort.postMessage({ id, error: e.message })
    }
  })
}

export class ReportReader {
  pending = new Map()
  id = 0
  constructor(ledger) {
    this.ledger = ledger
  }
  start() {
    const thread = new Worker(new URL('./reader.js', import.meta.url), {
      workerData: { usagePrismReader: true, path: this.ledger.path },
      execArgv: [],
    })
    this.thread = thread
    thread.on('message', ({ id, error, result }) => {
      const item = this.pending.get(id)
      if (!item) return
      this.pending.delete(id)
      if (!this.pending.size) thread.unref()
      if (error) item.reject(Error(error))
      else item.resolve(result)
    })
    thread.on('error', (e) => this.fail(thread, e))
    thread.on('exit', () => this.fail(thread, Error('reader stopped')))
    thread.unref()
  }
  fail(thread, e) {
    if (this.thread !== thread) return
    this.thread = null
    for (const item of this.pending.values()) item.reject(e)
    this.pending.clear()
  }
  async read(args, names) {
    if (this.closed) throw Error('reader closed')
    if (this.pending.size >= 32) throw Error('busy')
    if (!this.thread) this.start()
    const id = ++this.id
    return new Promise((resolve, reject) => {
      this.thread.postMessage({ id, args, names, context: this.ledger.context })
      this.pending.set(id, { resolve, reject })
      this.thread.ref()
    })
  }
  close() {
    this.closed = true
    const thread = this.thread
    if (!thread) return
    this.fail(thread, Error('reader closed'))
    return thread.terminate()
  }
}
