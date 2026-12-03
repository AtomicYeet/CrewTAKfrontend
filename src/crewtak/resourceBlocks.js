// Resources → Module Settings: the blocks on the Resources hub and who can
// see / change each one. Plain helpers (tested with `node --test`). The rules
// mirror the backend's internal/crewtak/resources/block_rules.go; keep them
// in step.

import { ALL_FILE_TYPES, normalizeFileTypes } from './documents.js'

export const ACCESS_LEVELS = [
  { label: 'Everyone', long: 'Everyone on the crew', value: 'everyone' },
  { label: 'Managers + admins', long: 'Managers and admins', value: 'managers' },
  { label: 'Admins only', long: 'Admins only', value: 'admins' },
]

const RANK = { admins: 2, everyone: 0, managers: 1 }

// Block types, picked when adding a block. Only one phone book is allowed.
export const BLOCK_KINDS = [
  { label: 'Documents', value: 'documents', hint: 'Upload PDFs, Word, Excel or pictures' },
  { label: 'Passwords & PINs', value: 'passwords', hint: 'Shared logins and codes, hidden until tapped' },
  { label: 'Phone book', value: 'contacts', hint: 'Names, phone numbers and emails' },
]

export const kindLabel = kind =>
  BLOCK_KINDS.find(k => k.value === kind)?.label || kind

// Only document blocks take file types.
export const usesFileTypes = kind => kind === 'documents'

// Types that can be added now: the phone book only if there isn't one.
export const addableKinds = blocks =>
  BLOCK_KINDS.filter(
    k => k.value !== 'contacts' || !(blocks || []).some(b => b.kind === 'contacts'),
  )

export const accessLabel = value =>
  ACCESS_LEVELS.find(l => l.value === value)?.label || value

// Who can manage can't be wider than who can view.
export const manageAllowed = (view, manage) =>
  (RANK[manage] ?? -1) >= (RANK[view] ?? 99)

// Keep "manage" valid when "view" changes.
export const fixManage = (view, manage) =>
  manageAllowed(view, manage) ? manage : view

// Icon keys (Resources.jsx maps each to a picture). Same list as blockIcons.
export const BLOCK_ICONS = [
  'contacts',
  'gavel',
  'handshake',
  'flight',
  'map',
  'folder',
  'description',
  'book',
  'fire',
  'medical',
  'warning',
  'build',
  'lock',
  'key',
]

export const MAX_BLOCK_TITLE = 60
export const MAX_BLOCK_BLURB = 120

export const NEW_BLOCK = {
  blurb: '',
  fileTypes: ALL_FILE_TYPES,
  hidden: false,
  icon: 'folder',
  kind: 'documents',
  manageAccess: 'managers',
  title: '',
  viewAccess: 'everyone',
}

// Starting icon and access for a new block of each type. Passwords and the
// phone book start open to the whole crew; documents start with admins and
// managers uploading.
export const KIND_DEFAULTS = {
  contacts: { icon: 'contacts', manageAccess: 'everyone', viewAccess: 'everyone' },
  documents: { icon: 'folder', manageAccess: 'managers', viewAccess: 'everyone' },
  passwords: { icon: 'lock', manageAccess: 'everyone', viewAccess: 'everyone' },
}

const collapseSpaces = s =>
  String(s || '')
    .trim()
    .replace(/\s+/g, ' ')

export const normalizeBlockFields = (fields = {}, kind = 'documents') => ({
  blurb: collapseSpaces(fields.blurb),
  fileTypes: usesFileTypes(kind)
    ? normalizeFileTypes(fields.fileTypes || [])
    : [],
  hidden: Boolean(fields.hidden),
  icon: String(fields.icon || '').trim() || 'folder',
  manageAccess: fields.manageAccess,
  title: collapseSpaces(fields.title),
  viewAccess: fields.viewAccess,
})

// Error message, or null. Same wording as normalizeBlock on the server.
export const blockError = (fields, kind = 'documents') => {
  const f = normalizeBlockFields(fields, kind)
  if (!f.title) return 'Name is required'
  if (f.title.length > MAX_BLOCK_TITLE)
    return `Name can be at most ${MAX_BLOCK_TITLE} characters`
  if (f.blurb.length > MAX_BLOCK_BLURB)
    return `Description can be at most ${MAX_BLOCK_BLURB} characters`
  if (!BLOCK_ICONS.includes(f.icon)) return 'Pick an icon from the list'
  if (!(f.viewAccess in RANK) || !(f.manageAccess in RANK))
    return 'Pick who can view and who can manage'
  if (!manageAllowed(f.viewAccess, f.manageAccess))
    return "Who can manage can't be wider than who can view"
  if (usesFileTypes(kind) && !f.fileTypes.length)
    return 'Pick at least one file type'
  return null
}

export const blockPath = block =>
  block.kind === 'contacts' ? '/resources/contacts' : `/resources/${block.key}`

export const blockCountText = block => {
  const n = block?.count
  if (n == null) return ''
  if (block.kind === 'contacts') return `${n} saved`
  if (block.kind === 'passwords') return `${n} ${n === 1 ? 'entry' : 'entries'}`
  return `${n} ${n === 1 ? 'document' : 'documents'}`
}

// The line under a block's name on the hub: description · count.
export const blockSubtitle = block =>
  [block?.blurb, blockCountText(block)].filter(Boolean).join(' · ')

// What the hub shows: blocks this person can open that aren't hidden.
export const hubBlocks = blocks =>
  (blocks || []).filter(b => b.canView && !b.hidden)

// "View: Everyone · Manage: Managers + admins"
export const accessSummary = block =>
  `View: ${accessLabel(block.viewAccess)} · Manage: ${accessLabel(block.manageAccess)}`

// Move the key at `index` up (-1) or down (+1). Returns a new list.
export const moveKey = (keys, index, delta) => {
  const to = index + delta
  if (to < 0 || to >= keys.length) return keys
  const out = [...keys]
  const [k] = out.splice(index, 1)
  out.splice(to, 0, k)
  return out
}

// What a block holds, for its row in Module Settings.
export const blockKindSummary = (block, fileTypesHint) =>
  usesFileTypes(block.kind)
    ? fileTypesHint(block.fileTypes || [])
    : kindLabel(block.kind)

// Who can upload, for the note crew members see on a document block.
export const manageNote = level => {
  if (level === 'admins') return 'Admins can upload and update documents here.'
  if (level === 'managers')
    return 'Admins and managers can upload and update documents here.'
  return ''
}
