import { lstatSync, mkdirSync, readFileSync, renameSync, unlinkSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { randomUUID, createHash } from 'node:crypto'
import { Community, effective, displayRate } from './community.js'

const fields = ['input', 'cacheRead', 'cacheWrite', 'output']
// One-way fingerprints distinguish the old auto-seeded rows from user edits.
// No price can be read from this set. New manual rows are never filtered.
const seeded = new Set([
  'c94864b2e58f9399cf661bab',
  'e18462f6d7b6fa5e49efe346',
  '48bc365ecc0baab2801c4dac',
  '3479fe5a6ce5fbbe76f9258c',
  '4826bd94c939e4e90ea86d82',
  'fcd94a224b296fec5062b926',
  'dbb643da47608f6cf5da6f0f',
  'd928318b75fc0ac63ea60872',
  '950b504174cbd51f52b2d421',
  '285fb245d7c349281cd576ef',
  '731ce9f210abf12cf8387c1f',
  '8519be235c93664e5bf6d0fc',
  '241084159e8dd1a65af4ba0c',
  '0e67e1f0ef6695f4dda63bd7',
  'dfb9f4f83cab3dc6e27b446b',
  'b2a035dda28a55d7a7b11b16',
  '0b33fcacc44ac081476e449c',
  '9e7ecccc94d373bc19084c93',
  'c311a36f99d152d244184ec9',
  'ce59c8f46bd56c23ce4791c0',
  'b3cd1fcf4fc990159c4a57f6',
  '2e7f8651de121602bbdbfa16',
  'cc76cff0d786475652975b3d',
  '1fd0c91d7eb070658d2f9ff1',
  'cbad68ce64d1554caab091b0',
  'c5e1ade1cc3765138959fa21',
  'a9ceb56a1ebd8fbccc694096',
])
function wasSeeded(key, r) {
  return seeded.has(
    createHash('sha256')
      .update(JSON.stringify([key, r.input, r.cacheRead, r.cacheWrite, r.output, r.peak]))
      .digest('hex')
      .slice(0, 24),
  )
}
const defaultHolidays = JSON.parse(readFileSync(new URL('./holidays.json', import.meta.url), 'utf8'))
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
  if (config.format === undefined) {
    for (const [key, rate] of rates) if (wasSeeded(key, rate)) rates.delete(key)
  } else if (config.format !== 2) throw Error('pricing')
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
    this.holidays = new Set(defaultHolidays)
    this.manual = new Map()
    this.community = new Community(dir)
    this.merge()
    mkdirSync(dir, { recursive: true, mode: 0o700 })
    this.file = join(dir, 'pricing.json')
    try {
      writeFileSync(
        this.file,
        JSON.stringify({ format: 2, holidays: defaultHolidays, rates: {} }, null, 2) + '\n',
        {
          flag: 'wx',
          mode: 0o600,
        },
      )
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
      this.manual = data.rates
      this.merge()
      this.original.valid = true
    } catch {
      this.warning = 'pricing-invalid'
    }
  }
  merge(rules = this.rules) {
    this.rules = rules
    this.rates = effective(this.manual, this.community.feed, rules)
  }
  list() {
    const result = new Map(this.manual)
    for (const [key, model] of this.community.feed?.models ?? [])
      if (!result.has(key)) result.set(key, displayRate(model, this.community.feed))
    return Object.fromEntries(result)
  }
  reset(model) {
    if (!this.manual.has(model)) throw Error('model')
    const next = new Map(this.manual)
    next.delete(model)
    this.write(next)
    return { model }
  }
  save(model, rate) {
    const [id, value] = normalize(model, rate)
    this.write(new Map(this.manual).set(id, value))
    return { model: id, rate: value }
  }
  write(next) {
    const original = this.original
    if (!original) throw Error('pricing-changed')
    if (!unchanged(this.file, original)) throw Error('pricing-changed')
    const tmp = `${this.file}.${randomUUID()}.tmp`
    let written, backup
    try {
      const raw =
        JSON.stringify(
          { format: 2, holidays: [...this.holidays], rates: Object.fromEntries(next) },
          null,
          2,
        ) + '\n'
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
    this.manual = next
    this.merge()
  }
}
