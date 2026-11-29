// Force list helpers for the Schedule module (/schedule). Plain JS so they
// can be tested with node --test. The ranking itself is done by the backend
// (internal/crewtak/schedule/forcelist); these helpers format it and check the
// "Log OT" form before it is sent. Keep the limits in step with normalizeOT in
// internal/crewtak/schedule/ot.go.
//
// Rules (project doc schedule-policy-rules):
// - Ranked by this year's OT hours, least at the top; ties go to the least
//   senior person. Every logged hour counts (OT, OT Forced, Hold, training).
// - A holdover past the end of your own shift is a Hold under 4 hours and a
//   Force (OT Forced) at 4 hours or more (SOG A22), worked out automatically.

export const HOLD_LIMIT_HOURS = 4
export const MAX_ENTRY_HOURS = 48
export const MAX_NOTE_LENGTH = 200

// Kinds an entry is stored as.
export const OT_KINDS = [
  { value: 'OT', label: 'OT', color: 'primary' },
  { value: 'OT_FORCED', label: 'OT Forced', color: 'danger' },
  { value: 'HOLD', label: 'Hold', color: 'warning' },
]

// Choices on the Log OT form. A holdover is classified from its hours.
export const OT_FORM_KINDS = [
  { value: 'OT', label: 'OT (picked up / training)' },
  { value: 'OT_FORCED', label: 'OT Forced' },
  { value: 'HOLDOVER', label: 'Holdover past own shift' },
]

export const otKindInfo = kind =>
  OT_KINDS.find(k => k.value === String(kind || '').toUpperCase()) || null

export const otKindLabel = kind => otKindInfo(kind)?.label || ''

// Hold under 4 h, OT Forced at 4 h or more. Returns null for bad hours.
export const classifyHoldover = hours => {
  const h = Number(hours)
  if (!Number.isFinite(h) || h <= 0) return null
  return Math.round(h * 60) >= HOLD_LIMIT_HOURS * 60 ? 'OT_FORCED' : 'HOLD'
}

// 1440 → "24", 210 → "3.5", 25 → "0.42"
export const formatHours = minutes => {
  const m = Number(minutes) || 0
  return String(Math.round((m / 60) * 100) / 100)
}

const pad = n => String(n).padStart(2, '0')

// YYYY-MM-DD for a Date's local calendar day.
export const isoDay = date =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`

// Tomorrow's local date as YYYY-MM-DD (the default day to check).
export const tomorrowIso = (now = new Date()) => {
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1)
  return isoDay(d)
}

const DAY_RE = /^(\d{4})-(\d{2})-(\d{2})$/

export const parseDay = value => {
  const m = DAY_RE.exec(String(value || '').trim())
  if (!m) return null
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])]
  const date = new Date(y, mo - 1, d)
  if (
    date.getFullYear() !== y ||
    date.getMonth() !== mo - 1 ||
    date.getDate() !== d
  ) {
    return null
  }
  return date
}

// "Mon, Nov 30"
export const formatDay = value => {
  const d = parseDay(value)
  if (!d) return value || ''
  return d.toLocaleDateString('en-US', {
    day: 'numeric',
    month: 'short',
    weekday: 'short',
  })
}

const START_RE = /^([01]\d|2[0-3]):[0-5]\d$/

// Returns the first problem with the Log OT form, or null when it's fine.
export const otEntryError = (
  { userId, workDate, hours, kind, startTime, note },
  now = new Date(),
) => {
  if (!userId) return 'Pick who worked it'
  const day = parseDay(workDate)
  if (!day) return 'Date must be a real date'
  if (day.getFullYear() < 2000 || day.getFullYear() > now.getFullYear() + 1)
    return 'Date is out of range'
  const h = Number(hours)
  if (hours === '' || !Number.isFinite(h) || h <= 0)
    return 'Hours must be more than 0'
  if (Math.round(h * 60) > MAX_ENTRY_HOURS * 60)
    return 'Hours must be between 0 and 48'
  if (!OT_FORM_KINDS.some(k => k.value === kind)) return 'Pick a kind of OT'
  if (startTime && !START_RE.test(String(startTime).trim()))
    return 'Start time must be 24-hour HH:MM'
  if (String(note || '').trim().length > MAX_NOTE_LENGTH)
    return 'Note is too long (200 characters max)'
  return null
}

// The request body for POST /crewtak/schedule/ot.
export const otEntryRequest = ({
  userId,
  workDate,
  hours,
  kind,
  startTime,
  note,
}) => ({
  hours: Number(hours),
  kind,
  note: String(note || '').trim(),
  startTime: String(startTime || '').trim(),
  userId: Number(userId),
  workDate: String(workDate || '').trim(),
})

// "OT 24 · Forced 6 · Hold 3.5" (only the parts that aren't zero).
export const breakdown = row => {
  const parts = []
  if (row?.otMinutes) parts.push(`OT ${formatHours(row.otMinutes)}`)
  if (row?.forcedMinutes) parts.push(`Forced ${formatHours(row.forcedMinutes)}`)
  if (row?.holdMinutes) parts.push(`Hold ${formatHours(row.holdMinutes)}`)
  return parts.join(' · ')
}
