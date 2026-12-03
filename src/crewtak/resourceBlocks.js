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
]

export const MAX_BLOCK_TITLE = 60
export const MAX_BLOCK_BLURB = 120

export const NEW_BLOCK = {
  blurb: '',
  fileTypes: ALL_FILE_TYPES,
  hidden: false,
  icon: 'folder',
  manageAccess: 'managers',
  title: '',
  viewAccess: 'everyone',
}

const collapseSpaces = s =>
  String(s || '')
    .trim()
    .replace(/\s+/g, ' ')

export const normalizeBlockFields = (fields = {}, kind = 'documents') => ({
  blurb: collapseSpaces(fields.blurb),
  fileTypes:
    kind === 'contacts' ? [] : normalizeFileTypes(fields.fileTypes || []),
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
  if (kind !== 'contacts' && !f.fileTypes.length)
    return 'Pick at least one file type'
  return null
}

export const blockPath = block =>
  block.kind === 'contacts' ? '/resources/contacts' : `/resources/${block.key}`

export const blockCountText = block => {
  const n = block?.count
  if (n == null) return ''
  if (block.kind === 'contacts') return `${n} saved`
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

// Who can upload, for the note crew members see on a document block.
export const manageNote = level => {
  if (level === 'admins') return 'Admins can upload and update documents here.'
  if (level === 'managers')
    return 'Admins and managers can upload and update documents here.'
  return ''
}
