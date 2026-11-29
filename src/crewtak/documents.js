// Policies and Union Docs (Resources): document libraries. Plain helpers with
// no imports so they can be tested with `node --test`. The rules mirror the
// backend (internal/crewtak/resources/document_rules.go); keep them in step.

export const DOC_CATEGORIES = {
  policies: {
    blurb: 'Department policies, SOGs and procedures',
    emptyText: 'No policies uploaded yet',
    path: '/resources/policies',
    testId: 'resources-policies',
    title: 'Policies',
  },
  union: {
    blurb: 'Union contract (CBA), MOUs and other union documents',
    emptyText: 'No union documents uploaded yet',
    path: '/resources/union',
    testId: 'resources-union',
    title: 'Union Docs',
  },
}

export const MAX_DOC_BYTES = 50 * 1024 * 1024
const MAX_TITLE = 150
const MAX_NOTES = 300

// Extension → what the page calls it. Same list as docKinds on the backend.
const KINDS = {
  '.doc': 'Word',
  '.docx': 'Word',
  '.gif': 'Image',
  '.heic': 'Image',
  '.heif': 'Image',
  '.jpeg': 'Image',
  '.jpg': 'Image',
  '.pdf': 'PDF',
  '.png': 'Image',
  '.webp': 'Image',
  '.xls': 'Excel',
  '.xlsx': 'Excel',
}

// For the file picker's accept attribute.
export const DOC_ACCEPT = [
  ...Object.keys(KINDS),
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'image/*',
].join(',')

const collapseSpaces = s =>
  String(s || '')
    .trim()
    .replace(/\s+/g, ' ')

export const fileExt = name => {
  const m = /\.[^./\\]+$/.exec(String(name || ''))
  return m ? m[0].toLowerCase() : ''
}

export const kindForName = name => KINDS[fileExt(name)] || 'File'

// Returns an error message, or null if the file can be uploaded. (The server
// also checks the file's contents.)
export const fileError = file => {
  if (!file) return 'Choose a file to upload'
  if (!KINDS[fileExt(file.name)])
    return 'Only PDF, Word, Excel and image files (JPG, PNG, GIF, WebP, HEIC) can be uploaded'
  if (!file.size) return 'That file is empty'
  if (file.size > MAX_DOC_BYTES) return 'That file is over the 50 MB limit'
  return null
}

// "SOG_A22 Holdovers.pdf" → "SOG A22 Holdovers"
export const titleFromFileName = name => {
  const base = String(name || '')
    .split(/[\\/]/)
    .pop()
  const ext = fileExt(base)
  return collapseSpaces(
    (ext ? base.slice(0, -ext.length) : base).replace(/_/g, ' '),
  ).slice(0, MAX_TITLE)
}

export const normalizeDocument = ({ notes, title } = {}) => ({
  notes: String(notes || '').trim(),
  title: collapseSpaces(title),
})

// Error for the title/notes, or null. `fileName` stands in for an empty
// title on upload (the server uses the file name too).
export const documentError = (input, fileName = '') => {
  const { notes, title } = normalizeDocument(input)
  if (!title && !titleFromFileName(fileName)) return 'Enter a title'
  if (title.length > MAX_TITLE) return 'Title can be at most 150 characters'
  if (notes.length > MAX_NOTES) return 'Notes can be at most 300 characters'
  return null
}

export const formatBytes = bytes => {
  const n = Number(bytes) || 0
  if (n < 1024) return `${n} B`
  if (n < 1024 * 1024) return `${Math.round(n / 1024)} KB`
  const mb = n / (1024 * 1024)
  return `${mb < 10 ? mb.toFixed(1) : Math.round(mb)} MB`
}

export const formatDocDate = value => {
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return ''
  return d.toLocaleDateString('en-US', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}

// Case-insensitive, numbers compared as numbers ("SOG A2" before "SOG A10").
const collator = new Intl.Collator('en', { numeric: true, sensitivity: 'base' })

export const sortDocuments = list =>
  [...(list || [])].sort(
    (a, b) => collator.compare(a.title, b.title) || a.id - b.id,
  )

// Search: title, notes or any file name in the history.
export const documentMatches = (doc, query) => {
  const q = collapseSpaces(query).toLowerCase()
  if (!q) return true
  const haystack = [
    doc.title,
    doc.notes,
    ...(doc.versions || []).map(v => v.fileName),
  ]
    .join(' ')
    .toLowerCase()
  return q.split(' ').every(word => haystack.includes(word))
}

// The server's links are relative to /api/v1.
export const absoluteLink = (apiBase, link) =>
  link ? `${String(apiBase || '').replace(/\/$/, '')}${link}` : ''
