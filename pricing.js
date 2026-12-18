import { lstatSync, mkdirSync, readFileSync, renameSync, unlinkSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { randomUUID } from 'node:crypto'

const fields = ['input', 'cacheRead', 'cacheWrite', 'output']
let builtin
function defaults() {
  return (builtin ??= JSON.parse(readFileSync(new URL('./prices.json', import.meta.url), 'utf8')))
}
export function normalize(model, rate) {
  if (typeof model !== 'string' || !model.trim() || model.length > 200 || /[\x00-\x1f]/.test(model))
    throw Error('model')
  const out = {}
  for (const k of [...fields, 'peak']) {
    const v = rate?.[k]
    if (!Number.isFinite(v) || v < (k === 'peak' ? 1 : 0) || v > 1000000) throw Error('price')
    out[k] = v
  }
  return [model.trim().toLowerCase(), out]
}
function parse(raw) {
  const config = JSON.parse(raw)
  if (
    !config ||
    typeof config !== 'object' ||
    Array.isArray(config) ||
    !Array.isArray(config.holidays) ||
    !config.holidays.every(
      (day) =>
        typeof day === 'string' &&
        /^\d{4}-\d{2}-\d{2}$/.test(day) &&
        Number.isFinite(Date.parse(day)) &&
        new Date(day).toISOString().slice(0, 10) === day,
    ) ||
    !config.rates ||
    typeof config.rates !== 'object' ||
    Array.isArray(config.rates)
  )
    throw Error('pricing')
  const rates = new Map(
    Object.entries(config.rates).map(([key, value]) => {
      const [id, rate] = normalize(key, value)
      return [id, rate]
    }),
  )
  if (rates.size !== Object.keys(config.rates).length) throw Error('pricing')
  return { holidays: new Set(config.holidays), rates }
}
function stamp(path) {
  try {
    const info = lstatSync(path, { bigint: true })
    return info.isFile() ? [info.dev, info.ino, info.size, info.mtimeNs, info.ctimeNs] : null
  } catch (e) {
    if (e.code === 'ENOENT') return null
    throw e
  }
}
function same(a, b) {
  return Boolean(a && b && a.every((value, i) => value === b[i]))
}
function unchanged(path, source) {
  const current = stamp(path)
  return same(current, source.identity) && readFileSync(path).equals(source.bytes)
}

export class Pricing {
  warning = ''
  constructor(dir) {
    const fallback = defaults()
    this.holidays = new Set(fallback.holidays)
    this.rates = new Map(Object.entries(fallback.rates).map(([key, value]) => normalize(key, value)))
    mkdirSync(dir, { recursive: true, mode: 0o700 })
    this.file = join(dir, 'pricing.json')
    try {
      writeFileSync(this.file, readFileSync(new URL('./prices.json', import.meta.url)), {
        flag: 'wx',
        mode: 0o600,
      })
    } catch (e) {
      if (e.code !== 'EEXIST') throw e
    }
    const identity = stamp(this.file)
    if (!identity) {
      this.warning = 'pricing-invalid'
      return
    }
    const bytes = readFileSync(this.file)
    this.original = { bytes, identity, valid: false }
    try {
      const data = parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes))
      this.holidays = data.holidays
      this.rates = data.rates
      this.original.valid = true
    } catch {
      this.warning = 'pricing-invalid'
    }
  }
  save(model, rate) {
    const [id, value] = normalize(model, rate)
    const next = new Map(this.rates).set(id, value)
    const original = this.original
    if (!original) throw Error('pricing-changed')
    if (!unchanged(this.file, original)) throw Error('pricing-changed')
    const tmp = `${this.file}.${randomUUID()}.tmp`
    let written, backup
    try {
      const raw =
        JSON.stringify({ holidays: [...this.holidays], rates: Object.fromEntries(next) }, null, 2) + '\n'
      writeFileSync(tmp, raw, { mode: 0o600, flag: 'wx' })
      if (!original.valid) {
        backup = `${this.file}.invalid.${randomUUID()}`
        writeFileSync(backup, original.bytes, { flag: 'wx', mode: 0o600 })
        written = true
      }
      if (!unchanged(this.file, original)) throw Error('pricing-changed')
      renameSync(tmp, this.file)
      written = false
      this.original = { bytes: Buffer.from(raw), identity: stamp(this.file), valid: true }
    } catch (e) {
      try {
        unlinkSync(tmp)
      } catch (cleanup) {
        if (cleanup.code !== 'ENOENT') throw cleanup
      }
      if (written) {
        try {
          unlinkSync(backup)
        } catch (cleanup) {
          if (cleanup.code !== 'ENOENT') throw cleanup
        }
      }
      throw e
    }
    this.warning = ''
    this.rates = next
    return { model: id, rate: value }
  }
}
