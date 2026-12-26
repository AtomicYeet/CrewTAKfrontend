import { hhmmOf } from './awsRules.js'

// Shift History helpers, free of app imports so they can be tested with plain
// Node (tests/shift-history.test.mjs). Backend: internal/crewtak/history/.

const DAY = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const MONTH = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
]

const dayMonth = d => `${DAY[d.getDay()]} ${d.getDate()} ${MONTH[d.getMonth()]}`

// "Sat 7 Nov – Mon 9 Nov 2026"
export const shiftDates = ({ endAt, startAt }) => {
  const end = new Date(endAt)
  return `${dayMonth(new Date(startAt))} – ${dayMonth(end)} ${end.getFullYear()}`
}

const sameDay = (a, b) => a.toDateString() === b.toDateString()

// "Sat 2000–2330", "Sat 2330–Sun 0300"
export const timeSpan = (startAt, endAt) => {
  if (!startAt) return ''
  const s = new Date(startAt)
  const start = `${DAY[s.getDay()]} ${hhmmOf(s)}`
  if (!endAt) return start
  const e = new Date(endAt)
  return `${start}–${sameDay(s, e) ? '' : `${DAY[e.getDay()]} `}${hhmmOf(e)}`
}

export const otHours = minutes => `${Math.round((minutes / 60) * 100) / 100} h`

// The sections of a shift, in page order.
export const SECTIONS = [
  { kind: 'officer', title: 'Crew Officer' },
  { kind: 'phone', title: 'Phones' },
  { kind: 'watch', title: 'Watch / sleep' },
  { kind: 'rig', title: 'Rigs' },
  { kind: 'dinner', title: 'Dinner' },
  { kind: 'aws', title: 'AWS' },
  { kind: 'garbage', title: 'Regulated Garbage' },
  { kind: 'ot', title: 'OT' },
]

// Being given one of these, or OT, means the person was there. (Cooking or
// tapping Done on garbage doesn't add anyone.)
const WORKED = ['officer', 'phone', 'watch', 'rig', 'ot']

// Everyone who worked the shift, by name, with any OT they were logged for.
export const whoWorked = entries => {
  const people = new Map()
  for (const e of entries) {
    if (!WORKED.includes(e.kind) || !e.name) continue
    const key = e.userId ?? e.name
    const p = people.get(key) || { name: e.name, ot: 0 }
    if (e.kind === 'ot') p.ot += e.minutes
    people.set(key, p)
  }
  return [...people.values()].sort((a, b) =>
    a.name.localeCompare(b.name, 'en', { sensitivity: 'base' }),
  )
}

// One entry as { label, value, note } for its section's list. The day is left
// off when the section already shows it.
export const entryText = e => {
  const day = e.day ? `Day ${e.day}` : ''
  switch (e.kind) {
    case 'phone':
      return {
        label: e.label,
        note: timeSpan(e.startAt, e.endAt),
        value: e.name,
      }
    case 'watch':
      return { label: `${day} · ${e.label}`, note: '', value: e.name }
    case 'dinner':
      return { label: day, note: '', value: e.name || e.note }
    case 'aws':
      return {
        label: day,
        note: timeSpan(e.startAt, e.endAt),
        value: e.label,
      }
    case 'garbage':
      return {
        label: `${day} · ${timeSpan(e.startAt)}`,
        note: [e.note, e.name && `Done ${timeSpan(e.endAt)} by ${e.name}`]
          .filter(Boolean)
          .join(' · '),
        value: e.label,
      }
    case 'ot':
      return {
        label: day,
        note: [`${e.label} ${otHours(e.minutes)}`, e.note]
          .filter(Boolean)
          .join(' · '),
        value: e.name,
      }
    default:
      return { label: e.label, note: '', value: e.name }
  }
}

// Lines for one section. Entries with the same label (several people on a
// rig, a phone that changed hands) share a line.
export const sectionLines = (entries, kind) => {
  const lines = []
  // By day, then in the order they were recorded (sort is stable).
  const list = entries
    .filter(e => e.kind === kind)
    .sort((a, b) => a.day - b.day)
  for (const e of list) {
    const { label, note, value } = entryText(e)
    const item = { entry: e, note, value }
    const last = lines[lines.length - 1]
    if (last?.label === label) last.items.push(item)
    else lines.push({ items: [item], label })
  }
  return lines
}

const count = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`

// "12 shifts · 14 matches" (matches only when entries were searched).
export const foundText = ({ hits, total }) =>
  [count(total, 'shift'), hits > 0 && count(hits, 'match', 'matches')]
    .filter(Boolean)
    .join(' · ')
