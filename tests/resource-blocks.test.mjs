import assert from 'node:assert/strict'
import test from 'node:test'

import {
  accessSummary,
  blockCountText,
  blockError,
  blockPath,
  blockSubtitle,
  fixManage,
  hubBlocks,
  manageAllowed,
  moveKey,
  NEW_BLOCK,
  normalizeBlockFields,
} from '../src/crewtak/resourceBlocks.js'

const ok = {
  fileTypes: ['image', 'pdf'],
  icon: 'flight',
  manageAccess: 'managers',
  title: '  Crash   Charts ',
  viewAccess: 'everyone',
}

test('block settings are tidied like the server', () => {
  const f = normalizeBlockFields(ok)
  assert.equal(f.title, 'Crash Charts')
  assert.deepEqual(f.fileTypes, ['pdf', 'image'])
  assert.deepEqual(normalizeBlockFields(ok, 'contacts').fileTypes, [])
  assert.equal(blockError(ok), null)
  assert.equal(blockError(NEW_BLOCK), 'Name is required')
})

test('block errors match block_rules.go', () => {
  assert.equal(blockError({ ...ok, title: 'x'.repeat(61) }), 'Name can be at most 60 characters')
  assert.equal(blockError({ ...ok, blurb: 'x'.repeat(121) }), 'Description can be at most 120 characters')
  assert.equal(blockError({ ...ok, icon: 'skull' }), 'Pick an icon from the list')
  assert.equal(blockError({ ...ok, viewAccess: 'nobody' }), 'Pick who can view and who can manage')
  assert.equal(
    blockError({ ...ok, manageAccess: 'everyone', viewAccess: 'admins' }),
    "Who can manage can't be wider than who can view",
  )
  assert.equal(blockError({ ...ok, fileTypes: [] }), 'Pick at least one file type')
  assert.equal(blockError({ ...ok, fileTypes: [] }, 'contacts'), null)
})

test('manage follows view', () => {
  assert.equal(manageAllowed('everyone', 'everyone'), true)
  assert.equal(manageAllowed('managers', 'everyone'), false)
  assert.equal(fixManage('admins', 'managers'), 'admins')
  assert.equal(fixManage('everyone', 'managers'), 'managers')
})

test('hub shows visible blocks with counts and paths', () => {
  const blocks = [
    { canView: true, count: 2, hidden: false, key: 'contacts', kind: 'contacts' },
    { canView: true, count: 1, hidden: false, key: 'crash-charts', kind: 'documents' },
    { canView: true, count: 0, hidden: true, key: 'union', kind: 'documents' },
    { canView: false, hidden: false, key: 'pre-plans', kind: 'documents' },
  ]
  assert.deepEqual(hubBlocks(blocks).map(b => b.key), ['contacts', 'crash-charts'])
  assert.equal(blockPath(blocks[0]), '/resources/contacts')
  assert.equal(blockPath(blocks[1]), '/resources/crash-charts')
  assert.equal(blockCountText(blocks[0]), '2 saved')
  assert.equal(blockCountText(blocks[1]), '1 document')
  assert.equal(blockCountText(blocks[2]), '0 documents')
  assert.equal(blockCountText(blocks[3]), '')
  assert.equal(blockSubtitle({ ...blocks[1], blurb: 'Aircraft charts' }), 'Aircraft charts · 1 document')
  assert.equal(blockSubtitle(blocks[2]), '0 documents')
  assert.equal(blockSubtitle({ blurb: 'Only text' }), 'Only text')
  assert.equal(
    accessSummary({ manageAccess: 'managers', viewAccess: 'everyone' }),
    'View: Everyone · Manage: Managers + admins',
  )
})

test('move up and down', () => {
  const keys = ['a', 'b', 'c']
  assert.deepEqual(moveKey(keys, 2, -1), ['a', 'c', 'b'])
  assert.deepEqual(moveKey(keys, 0, 1), ['b', 'a', 'c'])
  assert.equal(moveKey(keys, 0, -1), keys)
  assert.equal(moveKey(keys, 2, 1), keys)
})

test('block types', async () => {
  const { addableKinds, blockKindSummary, KIND_DEFAULTS, usesFileTypes } =
    await import('../src/crewtak/resourceBlocks.js')
  const { fileTypesHint } = await import('../src/crewtak/documents.js')
  const withBook = [{ kind: 'contacts' }, { kind: 'documents' }]
  assert.deepEqual(addableKinds(withBook).map(k => k.value), ['documents', 'passwords'])
  assert.deepEqual(addableKinds([]).map(k => k.value), ['documents', 'passwords', 'contacts'])
  assert.equal(usesFileTypes('passwords'), false)
  assert.equal(KIND_DEFAULTS.passwords.manageAccess, 'everyone')
  assert.equal(blockError({ ...ok, fileTypes: [], icon: 'lock' }, 'passwords'), null)
  assert.deepEqual(normalizeBlockFields(ok, 'passwords').fileTypes, [])
  assert.equal(blockKindSummary({ kind: 'passwords' }, fileTypesHint), 'Passwords & PINs')
  assert.equal(blockKindSummary({ fileTypes: ['pdf'], kind: 'documents' }, fileTypesHint), 'PDF')
  assert.equal(blockCountText({ count: 1, kind: 'passwords' }), '1 entry')
  assert.equal(blockCountText({ count: 3, kind: 'passwords' }), '3 entries')
})
