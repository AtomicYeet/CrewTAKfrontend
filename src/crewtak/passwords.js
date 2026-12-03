// Passwords & PINs blocks (Resources): communal department passwords and PIN
// codes. Plain helpers (tested with `node --test`). Rules mirror the
// backend's internal/crewtak/resources/secret_rules.go; keep them in step.

export const MAX_SECRET_TITLE = 100
export const MAX_SECRET_USERNAME = 150
export const MAX_SECRET_VALUE = 200
export const MAX_SECRET_NOTES = 300

// A shown password / PIN goes back to dots after this long.
export const REVEAL_MS = 30 * 1000

// What a hidden password / PIN looks like.
export const MASK = '••••••••'

const collapseSpaces = s =>
  String(s || '')
    .trim()
    .replace(/\s+/g, ' ')

export const normalizeSecretEntry = ({ notes, secret, title, username } = {}) => ({
  notes: String(notes || '').trim(),
  // Passwords keep their spaces; only line breaks at the ends go.
  secret: String(secret || '').replace(/^[\r\n]+|[\r\n]+$/g, ''),
  title: collapseSpaces(title),
  username: String(username || '').trim(),
})

// Error message or null. creating: a password / PIN is required; when
// editing an empty one keeps what's stored.
export const secretEntryError = (input, creating = true) => {
  const f = normalizeSecretEntry(input)
  if (!f.title) return 'Title is required'
  if (f.title.length > MAX_SECRET_TITLE)
    return `Title can be at most ${MAX_SECRET_TITLE} characters`
  if (f.username.length > MAX_SECRET_USERNAME)
    return `Username can be at most ${MAX_SECRET_USERNAME} characters`
  if (creating && !f.secret) return 'Enter the password or PIN'
  if (/[\r\n]/.test(f.secret)) return 'Password or PIN must be on one line'
  if (f.secret.length > MAX_SECRET_VALUE)
    return `Password or PIN can be at most ${MAX_SECRET_VALUE} characters`
  if (f.notes.length > MAX_SECRET_NOTES)
    return `Notes can be at most ${MAX_SECRET_NOTES} characters`
  return null
}

const collator = new Intl.Collator('en', { numeric: true, sensitivity: 'base' })

export const sortSecrets = list =>
  [...(list || [])].sort(
    (a, b) => collator.compare(a.title, b.title) || a.id - b.id,
  )

// Search: title, username and notes (never the password).
export const secretMatches = (entry, query) => {
  const q = collapseSpaces(query).toLowerCase()
  if (!q) return true
  const haystack = [entry.title, entry.username, entry.notes]
    .join(' ')
    .toLowerCase()
  return q.split(' ').every(word => haystack.includes(word))
}

// "Dec 2, 9:14 PM" for the viewing log.
export const formatViewedAt = value => {
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return ''
  return d.toLocaleString('en-US', {
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    month: 'short',
  })
}
