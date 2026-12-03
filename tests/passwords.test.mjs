import assert from 'node:assert/strict'
import test from 'node:test'

import {
  normalizeSecretEntry,
  REVEAL_MS,
  secretEntryError,
  secretMatches,
  sortSecrets,
} from '../src/crewtak/passwords.js'

test('entries are tidied like the server', () => {
  const f = normalizeSecretEntry({
    notes: ' by hangar ',
    secret: ' 12 34 \n',
    title: '  Gate 3   keypad ',
    username: ' ',
  })
  assert.deepEqual(f, {
    notes: 'by hangar',
    secret: ' 12 34 ',
    title: 'Gate 3 keypad',
    username: '',
  })
})

test('errors match secret_rules.go', () => {
  assert.equal(secretEntryError({ secret: '1', title: ' ' }), 'Title is required')
  assert.equal(secretEntryError({ title: 'x' }), 'Enter the password or PIN')
  assert.equal(secretEntryError({ title: 'x' }, false), null)
  assert.equal(secretEntryError({ secret: 'a\nb', title: 'x' }), 'Password or PIN must be on one line')
  assert.match(secretEntryError({ secret: '1', title: 'x'.repeat(101) }), /100/)
  assert.match(secretEntryError({ secret: '1', title: 'x', username: 'u'.repeat(151) }), /150/)
  assert.match(secretEntryError({ secret: 'p'.repeat(201), title: 'x' }), /200/)
  assert.match(secretEntryError({ notes: 'n'.repeat(301), secret: '1', title: 'x' }), /300/)
  assert.equal(secretEntryError({ secret: '0000', title: 'Gate 3' }), null)
})

test('sort and search', () => {
  const list = [
    { id: 1, notes: '', title: 'Gate 10', username: '' },
    { id: 2, notes: 'by hangar 3', title: 'Gate 2', username: 'ops' },
    { id: 3, notes: '', title: 'alarm panel', username: '' },
  ]
  assert.deepEqual(sortSecrets(list).map(s => s.id), [3, 2, 1])
  assert.equal(secretMatches(list[1], 'hangar'), true)
  assert.equal(secretMatches(list[1], 'OPS gate'), true)
  assert.equal(secretMatches(list[0], 'hangar'), false)
  assert.equal(REVEAL_MS, 30000)
})
