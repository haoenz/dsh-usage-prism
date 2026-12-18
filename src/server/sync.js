import { createHash } from 'node:crypto'
import { stat } from 'node:fs/promises'
import { setImmediate as yieldLoop } from 'node:timers/promises'
import { extractBatch } from './events.js'

// A revision is opaque and scoped to a single running persistence service.
// Across restarts trust an unchanged JSONL file, or verify the append-only log boundary.
const digest = (value) => createHash('sha256').update(JSON.stringify(value)).digest('hex')
async function fileStamp(snapshot) {
  if (snapshot.location?.kind !== 'jsonl') return null
  const f = await stat(snapshot.location.path, { bigint: true })
  if (Number(f.size) !== snapshot.sizeBytes) return null
  return { id: `${f.dev}:${f.ino}`, size: Number(f.size), time: `${f.mtimeNs}:${f.ctimeNs}` }
}
function checkpoint(text) {
  try {
    const c = JSON.parse(text)
    return c?.v === 3 && Number.isSafeInteger(c.offset) && c.offset > 0 && c.cursor ? c : null
  } catch {
    return null
  }
}
async function update(ledger, source, snap, signal, force, known) {
  const id = snap.header.id
  if (snap.formatStatus === 'migration-required') throw Error('migration')
  const file = await fileStamp(snap)
  const prev = force ? null : checkpoint(ledger.known.get(id)?.stamp)
  const count = snap.eventCount
  if (
    file &&
    prev?.file &&
    JSON.stringify(file) === JSON.stringify(prev.file) &&
    prev.header === digest(snap.header)
  )
    return
  signal.throwIfAborted()
  await yieldLoop(undefined, { signal })
  const handle = await source.open(id, 'read', { signal })
  try {
    const { header, inheritedEventCount: cut = 0 } = handle
    if (header.id !== id) throw Error('identity')
    const identity = digest(header)
    const same = prev && identity === prev.header && cut === prev.cut
    const grown = file
      ? file.id === prev?.file?.id && file.size > prev.file.size
      : Number.isSafeInteger(count) &&
        !prev?.file &&
        (count > prev?.offset || (!known && count === prev?.offset))
    let offset = 0,
      cursor = null,
      events
    if (same && grown) {
      const { events: chunk } = await handle.read(prev.offset - 1, undefined, { signal })
      if (
        chunk.length &&
        digest(chunk[0]) === prev.tail &&
        chunk.every((e, i) => e.seq === prev.offset - 1 + i) &&
        !chunk.slice(1).some((e) => e.type === 'session/end-seed' && e.data?.inherited === true)
      ) {
        if (chunk.length === 1 && count === prev.offset && !known) return
        if (chunk.length > 1) {
          offset = prev.offset
          cursor = prev.cursor
          events = chunk.slice(1)
        }
      }
    }
    if (!events) ({ events } = await handle.read(0, undefined, { signal }))
    signal.throwIfAborted()
    if (Number.isSafeInteger(count) && offset + events.length < count) throw Error('short-read')
    const result = extractBatch(events, header, offset ? 0 : cut, cursor)
    const next = offset + events.length
    const stamp =
      next > cut && events.at(-1)?.seq === next - 1
        ? JSON.stringify({
            v: 3,
            header: identity,
            cut,
            file,
            offset: next,
            tail: digest(events.at(-1)),
            cursor: result.cursor,
          })
        : ''
    ledger.writeBatch(header, result, stamp, offset > 0)
  } finally {
    await handle.close()
  }
}

export class Synchronizer {
  revisions = new Map()
  controller = new AbortController()
  status = {
    busy: false,
    done: 0,
    total: 0,
    errors: 0,
    updated: 0,
    lastSuccess: 0,
    retryAt: 0,
    failures: 0,
    lastError: null,
  }
  refresh(ledger, source, force = false) {
    if (this.pending) return this.pending
    if (this.source !== source) {
      this.source = source
      this.revisions.clear()
    }
    const state = (this.status = { ...this.status, busy: true, done: 0, total: 0 })
    const { signal } = this.controller
    this.pending = this.scan(ledger, source, state, signal, force).finally(() => {
      state.busy = false
      this.pending = null
    })
    return this.pending
  }
  async scan(ledger, source, state, signal, force) {
    let errors = 0,
      reason = null
    try {
      const snapshots = [...(await source.list({ signal }))].sort(
        (a, b) => b.header.createdAt - a.header.createdAt,
      )
      state.total = snapshots.length
      for (const snap of snapshots) {
        signal.throwIfAborted()
        const id = snap.header.id,
          known = this.revisions.has(id)
        try {
          if (
            !force &&
            known &&
            snap.revision != null &&
            this.revisions.get(id) === snap.revision &&
            snap.formatStatus !== 'migration-required'
          )
            continue
          await update(ledger, source, snap, signal, force, known)
          this.revisions.set(id, snap.revision)
        } catch (e) {
          if (signal.aborted) return
          this.revisions.delete(id)
          errors++
          reason = e.message === 'migration' ? 'migration' : 'read'
        } finally {
          state.done++
        }
      }
    } catch {
      if (signal.aborted) return
      errors++
      reason = 'list'
    }
    if (signal.aborted) return
    const now = Date.now()
    state.errors = errors
    state.lastError = reason
    state.updated = now
    if (errors) {
      state.failures++
      state.retryAt = now + Math.min(120000, 15000 * 2 ** (state.failures - 1))
    } else {
      state.lastSuccess = now
      state.retryAt = 0
      state.failures = 0
    }
  }
}
