const NAMES = {
  month: { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 },
  dow: { sun: 0, mon: 1, tue: 2, wed: 3, thu: 4, fri: 5, sat: 6 },
}
const RANGES = { minute: [0, 59], hour: [0, 23], dom: [1, 31], month: [1, 12], dow: [0, 6] }
const KINDS = ['minute', 'hour', 'dom', 'month', 'dow']
const MONTH_NAMES = ['', 'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const DOW_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

function nameToNum(token, kind) {
  if (/^\d+$/.test(token)) return Number(token)
  const t = token.toLowerCase()
  if (kind === 'month' && NAMES.month[t] != null) return NAMES.month[t]
  if (kind === 'dow' && NAMES.dow[t] != null) return NAMES.dow[t]
  return null
}

function parseField(field, kind) {
  const [min, max] = RANGES[kind]
  const set = new Set()
  for (const part of field.split(',')) {
    let step = 1
    let range = part
    if (part.includes('/')) {
      const [r, s] = part.split('/')
      range = r
      step = Number(s)
      if (!Number.isInteger(step) || step < 1) throw new Error(`bad step "${part}"`)
    }
    let lo
    let hi
    if (range === '*') { lo = min; hi = max }
    else if (range.includes('-')) {
      const [a, b] = range.split('-')
      lo = nameToNum(a, kind); hi = nameToNum(b, kind)
    } else { lo = hi = nameToNum(range, kind) }
    if (lo == null || hi == null || lo < min || hi > max || lo > hi) {
      throw new Error(`"${part}" is out of range ${min}-${max}`)
    }
    for (let i = lo; i <= hi; i += step) set.add(i)
  }
  return set
}

export function parseCron(expr) {
  const fields = expr.trim().split(/\s+/)
  if (fields.length !== 5) {
    return { ok: false, error: 'Expected 5 fields: minute hour day-of-month month day-of-week.' }
  }
  const model = {}
  for (let i = 0; i < 5; i++) {
    try { model[KINDS[i]] = parseField(fields[i], KINDS[i]) }
    catch (e) { return { ok: false, error: `Field ${i + 1} (${KINDS[i]}): ${e.message}` } }
  }
  return { ok: true, model }
}

function domDowMatch(model, d) {
  const domFull = model.dom.size === 31
  const dowFull = model.dow.size === 7
  const domMatch = model.dom.has(d.getDate())
  const dowMatch = model.dow.has(d.getDay())
  if (!domFull && !dowFull) return domMatch || dowMatch // cron OR semantics
  return domMatch && dowMatch
}

export function nextRuns(model, from, count) {
  const runs = []
  const d = new Date(from)
  d.setSeconds(0, 0)
  d.setMinutes(d.getMinutes() + 1)
  const limit = 366 * 24 * 60 * 5 // ~5 years of minutes
  let steps = 0
  while (runs.length < count && steps < limit) {
    if (
      model.minute.has(d.getMinutes()) &&
      model.hour.has(d.getHours()) &&
      model.month.has(d.getMonth() + 1) &&
      domDowMatch(model, d)
    ) {
      runs.push(new Date(d))
    }
    d.setMinutes(d.getMinutes() + 1)
    steps++
  }
  return runs
}

const pad = (n) => String(n).padStart(2, '0')

export function describeCron(model) {
  const mins = [...model.minute].sort((a, b) => a - b)
  const hours = [...model.hour].sort((a, b) => a - b)
  const parts = []
  if (model.minute.size === 60 && model.hour.size === 24) {
    parts.push('Every minute')
  } else if (model.minute.size === 1 && model.hour.size === 1) {
    parts.push(`At ${pad(hours[0])}:${pad(mins[0])}`)
  } else if (model.minute.size === 1) {
    parts.push(`At minute ${mins[0]} of ${model.hour.size === 24 ? 'every hour' : `hour(s) ${hours.join(', ')}`}`)
  } else {
    parts.push(`At minute(s) ${mins.join(', ')}${model.hour.size < 24 ? ` of hour(s) ${hours.join(', ')}` : ''}`)
  }
  if (model.dow.size < 7) parts.push(`on ${[...model.dow].sort((a, b) => a - b).map((n) => DOW_NAMES[n]).join(', ')}`)
  if (model.dom.size < 31) parts.push(`on day-of-month ${[...model.dom].sort((a, b) => a - b).join(', ')}`)
  if (model.month.size < 12) parts.push(`in ${[...model.month].sort((a, b) => a - b).map((n) => MONTH_NAMES[n]).join(', ')}`)
  return parts.join(' ') + '.'
}
