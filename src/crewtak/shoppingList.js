// Shopping List module (/shopping): the station needs board. Plain helpers
// with no imports so they can be tested with `node --test`. The checks
// mirror the backend's normalizeItem
// (internal/crewtak/shopping/item_rules.go); keep the two in step.

export const MAX_ITEM = 100
export const MAX_NOTES = 300

const collapseSpaces = s =>
  String(s || '')
    .trim()
    .replace(/\s+/g, ' ')

// Characters, not UTF-16 units, to match the backend's rune count.
const charCount = s => Array.from(s).length

export const normalizeItem = ({ item, notes } = {}) => ({
  item: collapseSpaces(item),
  notes: collapseSpaces(notes),
})

// Returns an error message, or null if the item is fine to save.
export const itemError = input => {
  const { item, notes } = normalizeItem(input)
  if (!item) return "Enter what's needed"
  if (charCount(item) > MAX_ITEM) return 'Item can be at most 100 characters'
  if (charCount(notes) > MAX_NOTES) return 'Notes can be at most 300 characters'
  return null
}

const addedTime = item => {
  const t = Date.parse(item?.addedAt || '')
  return Number.isNaN(t) ? 0 : t
}

// Oldest first, the way the whiteboard reads (new things at the bottom).
export const sortItems = items =>
  [...(items || [])].sort(
    (a, b) => addedTime(a) - addedTime(b) || (a.id || 0) - (b.id || 0),
  )

// "Dec 1, 2026", in the station's local time.
export const formatAddedDate = iso => {
  const d = new Date(iso || '')
  if (Number.isNaN(d.getTime())) return ''
  return d.toLocaleDateString('en-US', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}

// Full date and time, for the tooltip: "Tue, Dec 1, 2026, 2:29 PM".
export const formatAddedDateTime = iso => {
  const d = new Date(iso || '')
  if (Number.isNaN(d.getTime())) return ''
  return d.toLocaleString('en-US', {
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    month: 'short',
    weekday: 'short',
    year: 'numeric',
  })
}

// "Added by Alex Rickert · Dec 1, 2026"
export const addedLine = item => {
  const who = collapseSpaces(item?.addedByName) || 'Unknown'
  const when = formatAddedDate(item?.addedAt)
  return when ? `Added by ${who} · ${when}` : `Added by ${who}`
}
