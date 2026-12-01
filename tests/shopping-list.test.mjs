import assert from 'node:assert/strict'
import test from 'node:test'

import {
  addedLine,
  formatAddedDate,
  formatAddedDateTime,
  itemError,
  normalizeItem,
  sortItems,
} from '../src/crewtak/shoppingList.js'

test('normalize tidies spaces in item and notes', () => {
  assert.deepEqual(
    normalizeItem({
      item: '  USB-C   charger ',
      notes: ' for tablet\n in 31 ',
    }),
    { item: 'USB-C charger', notes: 'for tablet in 31' },
  )
  assert.deepEqual(normalizeItem({ item: 'C-batteries' }), {
    item: 'C-batteries',
    notes: '',
  })
})

test('item errors match the backend rules', () => {
  assert.equal(itemError({ item: 'Rain-X gallon' }), null)
  assert.equal(itemError({ item: '   ' }), "Enter what's needed")
  assert.equal(itemError({ notes: 'just notes' }), "Enter what's needed")
  assert.match(itemError({ item: 'a'.repeat(101) }), /at most 100/)
  assert.equal(itemError({ item: 'a'.repeat(100) }), null)
  assert.match(itemError({ item: 'x', notes: 'n'.repeat(301) }), /at most 300/)
  // Counts characters like the backend, not UTF-16 units.
  assert.equal(itemError({ item: '🔋'.repeat(100) }), null)
})

test('sorted oldest first, ties by id', () => {
  const at = h => new Date(Date.UTC(2026, 11, 1, h)).toISOString()
  const list = sortItems([
    { addedAt: at(16), id: 3, item: 'C-batteries' },
    { addedAt: at(14), id: 2, item: 'Rain-X' },
    { addedAt: at(14), id: 1, item: '40 W bulb' },
  ])
  assert.deepEqual(
    list.map(i => i.item),
    ['40 W bulb', 'Rain-X', 'C-batteries'],
  )
})

test('added line shows who and the date', () => {
  const addedAt = new Date(2026, 11, 1, 14, 29).toISOString()
  assert.equal(formatAddedDate(addedAt), 'Dec 1, 2026')
  assert.match(formatAddedDateTime(addedAt), /Tue, Dec 1, 2026,? 2:29\sPM/)
  assert.equal(
    addedLine({ addedAt, addedByName: 'Alex Rickert' }),
    'Added by Alex Rickert · Dec 1, 2026',
  )
  assert.equal(addedLine({ addedAt }), 'Added by Unknown · Dec 1, 2026')
  assert.equal(addedLine({ addedByName: 'Steven' }), 'Added by Steven')
  assert.equal(formatAddedDate('not a date'), '')
})
