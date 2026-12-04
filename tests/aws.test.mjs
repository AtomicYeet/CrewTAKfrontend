import assert from 'node:assert/strict'
import test from 'node:test'

import {
  blankRow,
  doorLabel,
  doorLabelError,
  moveDoorKey,
  normalizeClock,
  parseHHMM,
  pickableDoors,
  rowError,
  rowSpan,
  tidyDoorLabel,
  windowProblems,
} from '../src/crewtak/awsRules.js'

// Local-time Date (the station's browsers run on station time).
const at = (d, h, m) => new Date(2026, 11, d, h, m)

const doors = [
  { key: 'bc_east', label: 'BC East', removed: false },
  { key: 'tsa', label: 'TSA Checkpoint', removed: false },
  { key: 'salt_room', label: 'Salt Room', removed: true },
]

test('door names come from the crew list, then the starting names', () => {
  assert.equal(doorLabel('tsa', doors), 'TSA Checkpoint')
  assert.equal(doorLabel('salt_room', doors), 'Salt Room')
  assert.equal(doorLabel('delta', doors), 'Delta')
  assert.equal(doorLabel('delta'), 'Delta')
  assert.equal(doorLabel('cargo_ramp', doors), 'cargo_ramp')
})

test('removed doors are not offered', () => {
  assert.deepEqual(
    pickableDoors(doors).map(d => d.key),
    ['bc_east', 'tsa'],
  )
  assert.deepEqual(pickableDoors(undefined), [])
})

test('door name rules match the backend', () => {
  assert.equal(tidyDoorLabel('  Cargo   Ramp '), 'Cargo Ramp')
  assert.equal(doorLabelError('   ', doors), 'Enter a door name')
  assert.equal(doorLabelError('x'.repeat(40), doors), null)
  assert.match(doorLabelError('x'.repeat(41), doors), /40 characters/)
  assert.match(doorLabelError('bc east', doors), /already a door called/)
  // Renaming a door to its own name (or new casing) is fine.
  assert.equal(doorLabelError('bc EAST', doors, 'bc_east'), null)
  // A removed door's name is free (adding it brings the door back).
  assert.equal(doorLabelError('Salt Room', doors), null)
})

test('moveDoorKey', () => {
  assert.deepEqual(moveDoorKey(['a', 'b', 'c'], 0, 1), ['b', 'a', 'c'])
  assert.deepEqual(moveDoorKey(['a', 'b', 'c'], 2, -1), ['a', 'c', 'b'])
  assert.deepEqual(moveDoorKey(['a', 'b', 'c'], 0, -1), ['a', 'b', 'c'])
})

test('clock times', () => {
  assert.deepEqual(parseHHMM('1615'), { h: 16, m: 15 })
  assert.equal(parseHHMM('2460'), null)
  assert.equal(normalizeClock(''), '')
  assert.equal(normalizeClock('  '), '')
  assert.equal(normalizeClock('500'), '0500')
  assert.equal(normalizeClock('05:00'), '0500')
  assert.equal(normalizeClock('2330'), '2330')
  assert.equal(normalizeClock('2400'), null)
  assert.equal(normalizeClock('abc'), null)
})

test('new rows start blank on today', () => {
  const a = blankRow(at(4, 13, 11))
  const b = blankRow(at(4, 13, 11))
  assert.equal(a.date, '2026-12-04')
  assert.equal(a.door, null)
  assert.equal(a.startText, '')
  assert.equal(a.endText, '')
  assert.notEqual(a.id, b.id)
})

test('row span and errors', () => {
  const row = {
    date: '2026-12-04',
    door: 'tsa',
    endText: '1715',
    startText: '1615',
  }
  const span = rowSpan(row)
  assert.deepEqual([span.start, span.end], [at(4, 16, 15), at(4, 17, 15)])
  assert.equal(span.overnight, false)
  const late = rowSpan({ ...row, endText: '0030', startText: '2330' })
  assert.deepEqual(late.end, at(5, 0, 30))
  assert.equal(late.overnight, true)
  assert.equal(rowSpan({ ...row, date: '2026-02-30' }), null)
  assert.equal(rowSpan({ ...row, startText: '' }), null)
  assert.equal(rowError(row), null)
  assert.equal(rowError({ ...row, door: null }), 'Pick a door')
  assert.equal(rowError({ ...row, door: null }, 2), 'Row 2: Pick a door')
  assert.match(rowError({ ...row, endText: '99' }, 3), /^Row 3: Enter start/)
})

test('window: no limits means no warnings', () => {
  const span = { end: at(4, 3, 30), start: at(4, 2, 0) }
  assert.deepEqual(windowProblems(span, {}), [])
  assert.deepEqual(
    windowProblems(span, { earliestStart: '', latestEnd: '' }),
    [],
  )
  assert.deepEqual(windowProblems(null, { earliestStart: '0500' }), [])
})

test('window: same-day window', () => {
  const w = { earliestStart: '0500', latestEnd: '2300' }
  const ok = { end: at(4, 17, 15), start: at(4, 16, 15) }
  assert.deepEqual(windowProblems(ok, w), [])
  assert.deepEqual(
    windowProblems({ end: at(4, 23, 0), start: at(4, 5, 0) }, w),
    [],
  )
  assert.deepEqual(
    windowProblems({ end: at(4, 5, 30), start: at(4, 4, 30) }, w),
    ['starts at 0430, before the earliest start (0500)'],
  )
  assert.deepEqual(
    windowProblems({ end: at(4, 23, 45), start: at(4, 22, 0) }, w),
    ['ends at 2345, after the latest end (2300)'],
  )
  // Runs past midnight: ends after the latest end even though 0030 < 2300.
  assert.deepEqual(
    windowProblems({ end: at(5, 0, 30), start: at(4, 22, 0) }, w),
    ['ends at 0030, after the latest end (2300)'],
  )
  // Both.
  assert.equal(
    windowProblems({ end: at(4, 23, 30), start: at(4, 3, 0) }, w).length,
    2,
  )
})

test('window: only one limit set', () => {
  assert.deepEqual(
    windowProblems(
      { end: at(4, 23, 59), start: at(4, 22, 0) },
      { earliestStart: '0500' },
    ),
    [],
  )
  assert.deepEqual(
    windowProblems(
      { end: at(4, 23, 59), start: at(4, 22, 0) },
      { latestEnd: '2300' },
    ),
    ['ends at 2359, after the latest end (2300)'],
  )
})

test('window: runs past midnight (latest at or before earliest)', () => {
  const w = { earliestStart: '0500', latestEnd: '0100' }
  // 2330–0030 is inside.
  assert.deepEqual(
    windowProblems({ end: at(5, 0, 30), start: at(4, 23, 30) }, w),
    [],
  )
  // 0030–0045 belongs to the window that began the evening before.
  assert.deepEqual(
    windowProblems({ end: at(5, 0, 45), start: at(5, 0, 30) }, w),
    [],
  )
  assert.deepEqual(
    windowProblems({ end: at(5, 1, 30), start: at(5, 0, 30) }, w),
    ['ends at 0130, after the latest end (0100)'],
  )
  assert.deepEqual(
    windowProblems({ end: at(5, 3, 0), start: at(5, 2, 0) }, w),
    ['starts at 0200, before the earliest start (0500)'],
  )
})
