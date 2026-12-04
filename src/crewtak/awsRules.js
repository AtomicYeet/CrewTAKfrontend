// AWS rules with no imports, so they can be tested with plain Node
// (tests/aws.test.mjs). Re-exported from ./aws. Keep in step with the
// backend's internal/crewtak/shiftinfo/aws_rules.go.

// Each crew starts with these doors (StartingAWSDoors in aws_rules.go). The
// real list comes from AWS settings; these only name a door while it loads.
export const STARTING_AWS_DOORS = [
  { key: 'bc_east', label: 'BC East' },
  { key: 'bc_west', label: 'BC West' },
  { key: 'tsa', label: 'TSA' },
  { key: 'ff_door', label: 'FF Door' },
  { key: 'united', label: 'United' },
  { key: 'delta', label: 'Delta' },
  { key: 'american', label: 'American' },
  { key: 'allegiant', label: 'Allegiant' },
  { key: 'salt_room', label: 'Salt Room' },
  { key: 'basement', label: 'Basement' },
]

// Most events one Add can save (maxAWSBatch).
export const MAX_AWS_ROWS = 20

// Longest door name (maxDoorLabel).
export const MAX_DOOR_LABEL = 40

// A door's name. `doors` is the crew's list from AWS settings (removed doors
// are in it too, so older events keep their name).
export const doorLabel = (key, doors) =>
  (doors || []).find(d => d.key === key)?.label ||
  STARTING_AWS_DOORS.find(d => d.key === key)?.label ||
  key

// Doors the add form offers: the crew's list without removed ones.
export const pickableDoors = doors => (doors || []).filter(d => !d.removed)

// Trims and collapses spaces; null when the name is fine, else the problem.
export const tidyDoorLabel = text => (text || '').replace(/\s+/g, ' ').trim()

export const doorLabelError = (text, doors = [], exceptKey = null) => {
  const label = tidyDoorLabel(text)
  if (!label) return 'Enter a door name'
  if ([...label].length > MAX_DOOR_LABEL)
    return `Door names can be at most ${MAX_DOOR_LABEL} characters`
  const lower = label.toLowerCase()
  if (
    pickableDoors(doors).some(
      d => d.key !== exceptKey && d.label.toLowerCase() === lower,
    )
  )
    return `There's already a door called ${label}`
  return null
}

// Moves the key at `index` up (-1) or down (+1).
export const moveDoorKey = (keys, index, delta) => {
  const to = index + delta
  if (to < 0 || to >= keys.length) return keys
  const out = [...keys]
  const [k] = out.splice(index, 1)
  out.splice(to, 0, k)
  return out
}

// "1615" or "16:15" → { h, m }, or null if it isn't a valid 24-hour time.
export const parseHHMM = text => {
  const t = (text || '').trim().replace(':', '')
  if (!/^\d{3,4}$/.test(t)) return null
  const h = Number(t.slice(0, -2))
  const m = Number(t.slice(-2))
  if (h > 23 || m > 59) return null
  return { h, m }
}

const pad2 = n => String(n).padStart(2, '0')

// Station-style 24-hour time: 1615.
export const hhmmOf = date =>
  `${pad2(date.getHours())}${pad2(date.getMinutes())}`

// "0500", "500" or "05:00" → "0500". Empty → '' (not set). null if it isn't
// a valid 24-hour time (normalizeClock).
export const normalizeClock = text => {
  if ((text || '').trim() === '') return ''
  const p = parseHHMM(text)
  return p ? `${pad2(p.h)}${pad2(p.m)}` : null
}

// An empty add-form row. Every new row starts blank on today's date.
let rowSeq = 0
export const blankRow = (today = new Date()) => ({
  id: `row-${++rowSeq}`,
  date: `${today.getFullYear()}-${pad2(today.getMonth() + 1)}-${pad2(today.getDate())}`,
  door: null,
  endText: '',
  startText: '',
})

// A row's start/end as local Dates, or null until date and both times are
// valid. An end time at or before the start runs past midnight.
export const rowSpan = ({ date, endText, startText }) => {
  const s = parseHHMM(startText)
  const e = parseHHMM(endText)
  const d = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date || '')
  if (!d || !s || !e) return null
  const [y, mo, day] = [Number(d[1]), Number(d[2]) - 1, Number(d[3])]
  const start = new Date(y, mo, day, s.h, s.m)
  if (start.getMonth() !== mo || start.getDate() !== day) return null
  const end = new Date(y, mo, day, e.h, e.m)
  if (end <= start) end.setDate(end.getDate() + 1)
  return { end, overnight: end.getDate() !== start.getDate(), start }
}

// What's wrong with a row before it can be saved, or null. `n` is the row's
// number when there's more than one row.
export const rowError = (row, n = null) => {
  const prefix = n ? `Row ${n}: ` : ''
  if (!row.door) return `${prefix}Pick a door`
  if (!rowSpan(row))
    return `${prefix}Enter start and end as 24-hour times, like 1615`
  return null
}

const MINUTES_PER_DAY = 24 * 60

const clockMinutes = hhmm => {
  const p = parseHHMM(hhmm)
  return p ? p.h * 60 + p.m : null
}

// What's outside the crew's window for an event ({ start, end } Dates, local
// station time): e.g. ["starts at 0430, before the earliest start (0500)"].
// Empty when it's inside or no limits are set. A latest end at or before the
// earliest start means the window runs past midnight. The AWS page only
// warns; it still lets the event be added once confirmed.
export const windowProblems = (span, { earliestStart, latestEnd } = {}) => {
  if (!span) return []
  const earliest = clockMinutes(earliestStart)
  let latest = clockMinutes(latestEnd)
  if (earliest === null && latest === null) return []
  // Clock minutes from the start day's midnight (end can be the next day).
  // Calendar days, not elapsed time, so DST changes don't shift it.
  const dayOf = d => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())
  const days = Math.round((dayOf(span.end) - dayOf(span.start)) / 86400000)
  let startMin = span.start.getHours() * 60 + span.start.getMinutes()
  let endMin =
    days * MINUTES_PER_DAY + span.end.getHours() * 60 + span.end.getMinutes()
  if (earliest !== null && latest !== null && latest <= earliest) {
    latest += MINUTES_PER_DAY
    // Early-morning start: inside the window that began the evening before.
    if (startMin < latest - MINUTES_PER_DAY) {
      startMin += MINUTES_PER_DAY
      endMin += MINUTES_PER_DAY
    }
  }
  const out = []
  if (earliest !== null && startMin < earliest)
    out.push(
      `starts at ${hhmmOf(span.start)}, before the earliest start (${earliestStart})`,
    )
  if (latest !== null && endMin > latest)
    out.push(`ends at ${hhmmOf(span.end)}, after the latest end (${latestEnd})`)
  return out
}
