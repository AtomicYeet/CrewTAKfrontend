import assert from 'node:assert/strict'
import test from 'node:test'

import {
  arrivalDate,
  arrivalError,
  arrivalFields,
  arrivalRow,
  blankArrival,
  canUndo,
  doneAfterError,
  garbageStatus,
  groupArrivals,
} from '../src/crewtak/garbageRules.js'

// Local time (the station's browsers run on station time).
const at = (d, h, m = 0) => new Date(2026, 11, d, h, m)
const row = patch => ({
  ...blankArrival(at(26, 10)),
  origin: 'GDL',
  timeText: '1615',
  ...patch,
})

test('a new row is blank on today, and needs a time and an origin', () => {
  const blank = blankArrival(at(26, 10))
  assert.equal(blank.date, '2026-12-26')
  assert.match(arrivalError(blank), /24-hour time/)
  assert.match(arrivalError({ ...blank, timeText: '1615' }), /coming from/)
  assert.equal(arrivalError(row()), null)
  assert.match(arrivalError(row({ timeText: '2515' }), 2), /^Row 2: /)
  assert.match(arrivalError(row({ origin: 'x'.repeat(61) })), /60/)
  assert.match(arrivalError(row({ note: 'x'.repeat(256) })), /255/)
  assert.equal(arrivalError(row({ note: 'x'.repeat(255) })), null)
  assert.equal(arrivalDate(row({ date: '2026-02-30' })), null)
})

test('what is sent, and back into a form row', () => {
  const f = arrivalFields(row({ note: ' a  b ', origin: '  Munich,  Germany' }))
  assert.deepEqual(f, {
    arrivalAt: at(26, 16, 15).toISOString(),
    note: 'a b',
    origin: 'Munich, Germany',
  })
  const back = arrivalRow({ arrival: at(27, 5, 5), id: 3, origin: 'GDL' })
  assert.equal(back.timeText, '0505')
  assert.equal(arrivalDate(back).getTime(), at(27, 5, 5).getTime())
})

test('status and undo', () => {
  const a = { arrival: at(26, 16), done: at(26, 20), tapped: false }
  assert.equal(garbageStatus(a, at(26, 15)), 'upcoming')
  assert.equal(garbageStatus(a, at(26, 16)), 'active')
  assert.equal(garbageStatus(a, at(26, 20)), 'done')
  assert.equal(canUndo(a, at(26, 21), 4), false)
  const tapped = { ...a, done: at(26, 17), tapped: true }
  assert.equal(garbageStatus(tapped, at(26, 16, 59)), 'done')
  assert.equal(canUndo(tapped, at(26, 18), 4), true)
  assert.equal(canUndo(tapped, at(26, 20), 4), false)
})

test('groups by shift day', () => {
  const bounds = { end: at(28, 7), start: at(26, 7) }
  const list = [at(26, 5), at(26, 7), at(27, 6, 59), at(27, 7), at(28, 7)].map(
    (arrival, id) => ({ arrival, id }),
  )
  const ids = l => l.map(a => a.id)
  const g = groupArrivals(list, bounds)
  assert.deepEqual(ids(g.carried), [0])
  assert.deepEqual(g.days.map(ids), [[1, 2], [3]])
  assert.deepEqual(ids(g.later), [4])
})

test('hours setting', () => {
  for (const ok of ['1', '4', '48']) assert.equal(doneAfterError(ok), null)
  for (const bad of ['', '0', '49', '1.5', 'x']) assert.ok(doneAfterError(bad))
})
