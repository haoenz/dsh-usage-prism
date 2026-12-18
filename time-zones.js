// Calendar dates, unlike instants, are stepped in UTC so DST never skips a day.
export const beijing = 'Asia/Shanghai'
export const shiftDay = (date, n) => new Date(Date.parse(date) + n * 86400000).toISOString().slice(0, 10)
export function zoneName(value) {
  if (typeof value !== 'string' || !value || value.length > 80 || /^[+-]/.test(value)) throw Error('timezone')
  try {
    return new Intl.DateTimeFormat('en', { timeZone: value }).resolvedOptions().timeZone
  } catch {
    throw Error('timezone')
  }
}

// Compute the UTC offset once per occupied hour. Where an offset changes inside an
// hour (e.g. Lord Howe), use the exact instant instead. Keep the cache bounded.
export function clock(zone) {
  const format = new Intl.DateTimeFormat('en-US', { timeZone: zone, timeZoneName: 'longOffset' })
  const offsets = new Map()
  function offset(time) {
    const text = format.formatToParts(time).find((p) => p.type === 'timeZoneName').value
    if (text === 'GMT') return 0
    const [h, m, s = 0] = text.slice(4).split(':').map(Number)
    return (text[3] === '-' ? -1 : 1) * (h * 3600 + m * 60 + s) * 1000
  }
  function offsetAt(time) {
    if (zone === 'UTC') return 0
    if (zone === beijing && time >= Date.UTC(1992, 0, 1)) return 28800000
    const start = Math.floor(time / 3600000) * 3600000
    if (!offsets.has(start)) {
      const first = offset(start)
      if (offsets.size >= 16384) offsets.clear()
      offsets.set(start, first === offset(start + 3599999) ? first : null)
    }
    return offsets.get(start) ?? offset(time)
  }
  let prev, value
  return (time) => {
    if (time === prev) return value
    const date = new Date(time + offsetAt(time))
    const hour = date.getUTCHours(),
      week = date.getUTCDay()
    value = {
      day: date.toISOString().slice(0, 10),
      hour,
      weekday: week || 7,
      minute: hour * 60 + date.getUTCMinutes(),
      block: Math.floor(date.getUTCMinutes() / 10),
      peak: week > 0 && week < 6 && ((hour >= 9 && hour < 12) || (hour >= 14 && hour < 18)),
    }
    prev = time
    return value
  }
}
