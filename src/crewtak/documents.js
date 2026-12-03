// Resources document libraries (Policies, Union Docs, Crash Charts and any
// block added in Module Settings). Plain helpers with no imports so they can
// be tested with `node --test`. The rules mirror the backend
// (internal/crewtak/resources/document_rules.go and block_rules.go); keep
// them in step.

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

// File type groups a block can accept (block_rules.go fileTypeExts).
export const FILE_TYPES = [
  {
    exts: ['.pdf'],
    label: 'PDF',
    mime: ['application/pdf'],
    name: 'PDF',
    value: 'pdf',
  },
  {
    exts: ['.doc', '.docx'],
    label: 'Word',
    mime: [
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    ],
    name: 'Word',
    value: 'word',
  },
  {
    exts: ['.xls', '.xlsx'],
    label: 'Excel',
    mime: [
      'application/vnd.ms-excel',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    ],
    name: 'Excel',
    value: 'excel',
  },
  {
    exts: ['.jpg', '.jpeg', '.png', '.gif', '.webp', '.heic', '.heif'],
    label: 'Pictures',
    mime: ['image/*'],
    name: 'image (JPG, PNG, GIF, WebP, HEIC)',
    value: 'image',
  },
]

export const ALL_FILE_TYPES = FILE_TYPES.map(t => t.value)

// Known groups only, in the standard order.
export const normalizeFileTypes = types => {
  const want = new Set(
    (types || []).map(t =>
      String(t || '')
        .trim()
        .toLowerCase(),
    ),
  )
  return ALL_FILE_TYPES.filter(t => want.has(t))
}

const typeInfo = types =>
  FILE_TYPES.filter(t => normalizeFileTypes(types).includes(t.value))

const andList = names =>
  names.length < 2
    ? names.join('')
    : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`

// ['pdf', 'image'] → "PDF and image (JPG, PNG, GIF, WebP, HEIC)"
export const fileTypesText = types => andList(typeInfo(types).map(t => t.name))

// ['pdf', 'image'] → "PDF or picture" (the upload hint)
export const fileTypesHint = types => {
  const names = typeInfo(types).map(t =>
    t.value === 'image' ? 'picture' : t.label,
  )
  return names.length < 2
    ? names.join('')
    : `${names.slice(0, -1).join(', ')} or ${names[names.length - 1]}`
}

// For the file picker's accept attribute.
export const docAccept = (types = ALL_FILE_TYPES) =>
  typeInfo(types)
    .flatMap(t => [...t.exts, ...t.mime])
    .join(',')

export const DOC_ACCEPT = docAccept()

const collapseSpaces = s =>
  String(s || '')
    .trim()
    .replace(/\s+/g, ' ')

export const fileExt = name => {
  const m = /\.[^./\\]+$/.exec(String(name || ''))
  return m ? m[0].toLowerCase() : ''
}

export const kindForName = name => KINDS[fileExt(name)] || 'File'

// Returns an error message, or null if the file can be uploaded to a block
// that takes `types`. (The server also checks the file's contents.)
export const fileError = (file, types = ALL_FILE_TYPES) => {
  if (!file) return 'Choose a file to upload'
  const ext = fileExt(file.name)
  if (!typeInfo(types).some(t => t.exts.includes(ext)))
    return `Only ${fileTypesText(types)} files can be uploaded here`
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
