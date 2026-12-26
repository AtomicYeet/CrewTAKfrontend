import assert from 'node:assert/strict'
import test from 'node:test'

import {
  areasLeft,
  checkLine,
  groupAreas,
  issueError,
  monthLabel,
  shiftMonth,
} from '../src/crewtak/extinguisherRules.js'

const areas = [
  { check: null, key: 'fbo', shift: 'A' },
  { check: { issue: true }, key: 'sre', shift: 'B' },
  { check: null, key: 'fuel', shift: 'B' },
]

test('groups by shift and what is left', () => {
  assert.deepEqual(
    groupAreas(areas).map(g => [g.shift, g.done, g.areas.length]),
    [
      ['A', 0, 1],
      ['B', 1, 2],
      ['C', 0, 0],
    ],
  )
  // An area with an issue has still been inspected.
  assert.deepEqual(
    areasLeft(areas, 'B').map(a => a.key),
    ['fuel'],
  )
  assert.deepEqual(areasLeft(undefined, 'B'), [])
})

test('months', () => {
  assert.equal(monthLabel('2026-12'), 'December 2026')
  assert.equal(shiftMonth('2026-12', 1), '2027-01')
  assert.equal(shiftMonth('2027-01', -1), '2026-12')
})

test('issue note', () => {
  assert.match(issueError('  '), /what's wrong/)
  assert.equal(issueError('x'.repeat(300)), null)
  assert.match(issueError('x'.repeat(301)), /300/)
})

test('who, when and how', () => {
  const at = new Date(2026, 11, 26, 14, 5).toISOString()
  assert.equal(
    checkLine({ at, by: 'Alex', source: 'hand' }),
    'Alex · Dec 26, 14:05 · by hand',
  )
  assert.match(
    checkLine({ at, by: 'Alex', source: 'aerosimple' }),
    /Aerosimple/,
  )
})
