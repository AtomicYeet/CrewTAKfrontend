import { parseHHMM } from './awsRules.js'

// Regulated Garbage rules, kept free of app imports so they can be tested
// with plain Node (tests/garbage.test.mjs). Keep in step with the backend's
// internal/crewtak/garbage/rules.go.

export const MAX_ORIGIN = 60
export const MAX_NOTE = 255
export const MAX_GARBAGE_ROWS = 20
export const DEFAULT_DONE_AFTER_HOURS = 4
export const DONE_AFTER_LIMITS = { max: 48, min: 1 }

// The notice email, as a PDF or a screenshot / photo.
export const GARBAGE_FILE_TYPES = ['pdf', 'image']

const pad2 = n => String(n).padStart(2, '0')
const tidy = text => (text || '').replace(/\s+/g, ' ').trim()

export const dateInputValue = date =>
  `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`

// An empty add-form row on today's date.
let rowSeq = 0
export const blankArrival = (today = new Date()) => ({
  date: dateInputValue(today),
  file: null,
  id: `row-${++rowSeq}`,
  note: '',
  origin: '',
  timeText: '',
})

// A saved arrival as a form row, for editing.
export const arrivalRow = arrival => ({
  date: dateInputValue(arrival.arrival),
  id: `edit-${arrival.id}`,
  note: arrival.note || '',
  origin: arrival.origin,
  timeText: `${pad2(arrival.arrival.getHours())}${pad2(arrival.arrival.getMinutes())}`,
})

// A row's arrival as a local Date, or null until the date and time are valid.
export const arrivalDate = ({ date, timeText }) => {
  const t = parseHHMM(timeText)
  const d = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date || '')
  if (!d || !t) return null
  const [y, mo, day] = [Number(d[1]), Number(d[2]) - 1, Number(d[3])]
  const at = new Date(y, mo, day, t.h, t.m)
  return at.getMonth() === mo && at.getDate() === day ? at : null
}

export const arrivalFields = row => ({
  arrivalAt: arrivalDate(row)?.toISOString(),
  note: tidy(row.note),
  origin: tidy(row.origin),
})

// What's wrong with a row, or null. `n` is its number when there are several.
export const arrivalError = (row, n = null) => {
  const prefix = n ? `Row ${n}: ` : ''
  const { note, origin } = arrivalFields(row)
  if (!arrivalDate(row))
    return `${prefix}Enter the arrival date and a 24-hour time, like 1615`
  if (!origin) return `${prefix}Enter where the flight is coming from`
  if ([...origin].length > MAX_ORIGIN)
    return `${prefix}Flight origin can be at most ${MAX_ORIGIN} characters`
  if ([...note].length > MAX_NOTE)
    return `${prefix}Notes can be at most ${MAX_NOTE} characters`
  return null
}

// 'done' (tapped, or its time to cross itself out has passed), 'active'
// (landed, not done) or 'upcoming'.
export const garbageStatus = (arrival, now) => {
  // A tap counts at once, even if this page's clock is a little behind.
  if (arrival.tapped || arrival.done <= now) return 'done'
  if (arrival.arrival <= now) return 'active'
  return 'upcoming'
}

// Done was tapped and it wouldn't have crossed itself out yet.
export const canUndo = (arrival, now, doneAfterHours) =>
  arrival.tapped &&
  now.getTime() < arrival.arrival.getTime() + doneAfterHours * 3600000

// Splits the list around the tour `bounds` ({ start, end }): left over from
// the last shift, this shift's Day 1 and Day 2, and later shifts.
export const groupArrivals = (list, bounds) => {
  const out = { carried: [], days: [[], []], later: [] }
  if (!bounds) return { ...out, later: list || [] }
  const day2 = new Date(bounds.start)
  day2.setDate(day2.getDate() + 1)
  for (const a of list || []) {
    if (a.arrival < bounds.start) out.carried.push(a)
    else if (a.arrival >= bounds.end) out.later.push(a)
    else out.days[a.arrival < day2 ? 0 : 1].push(a)
  }
  return out
}

export const doneAfterError = text => {
  const n = Number(text)
  const { max, min } = DONE_AFTER_LIMITS
  return Number.isInteger(n) && n >= min && n <= max
    ? null
    : `Enter a whole number from ${min} to ${max}`
}
