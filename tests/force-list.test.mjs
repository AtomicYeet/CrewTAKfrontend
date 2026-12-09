import assert from 'node:assert/strict'
import test from 'node:test'

import {
  breakdown,
  classifyHoldover,
  formatDay,
  formatHours,
  otEntryError,
  otEntryRequest,
  otKindLabel,
  tomorrowIso,
} from '../src/crewtak/forceListRules.js'

test('holdover: under 4 h is a Hold, 4 h or more is a Force (SOG A22)', () => {
  assert.equal(classifyHoldover(3.5), 'HOLD')
  assert.equal(classifyHoldover('3.99'), 'HOLD')
  assert.equal(classifyHoldover(4), 'OT_FORCED')
  assert.equal(classifyHoldover(5), 'OT_FORCED')
  assert.equal(classifyHoldover(0), null)
  assert.equal(classifyHoldover('x'), null)
})

test('hours format from minutes', () => {
  assert.equal(formatHours(1440), '24')
  assert.equal(formatHours(210), '3.5')
  assert.equal(formatHours(25), '0.42')
  assert.equal(formatHours(0), '0')
  assert.equal(formatHours(undefined), '0')
})

test('kind labels', () => {
  assert.equal(otKindLabel('OT_FORCED'), 'OT Forced')
  assert.equal(otKindLabel('hold'), 'Hold')
  assert.equal(otKindLabel('VACATION'), '')
})

test('tomorrow and day formatting', () => {
  assert.equal(tomorrowIso(new Date(2026, 10, 28, 18, 0)), '2026-11-29')
  assert.equal(tomorrowIso(new Date(2026, 11, 31, 9, 0)), '2027-01-01')
  assert.equal(formatDay('2026-11-30'), 'Mon, Nov 30')
  assert.equal(formatDay('nope'), 'nope')
})

test('Log OT form checks match the backend', () => {
  const now = new Date(2026, 10, 28)
  const good = { userId: 3, workDate: '2026-11-30', hours: '24', kind: 'OT' }
  assert.equal(otEntryError(good, now), null)
  assert.equal(
    otEntryError(
      { ...good, kind: 'HOLDOVER', hours: '3.5', startTime: '07:00' },
      now,
    ),
    null,
  )
  assert.equal(otEntryError({ ...good, userId: '' }, now), 'Pick who worked it')
  assert.equal(
    otEntryError({ ...good, workDate: '2026-02-30' }, now),
    'Date must be a real date',
  )
  assert.equal(
    otEntryError({ ...good, workDate: '2030-01-01' }, now),
    'Date is out of range',
  )
  assert.equal(
    otEntryError({ ...good, hours: '' }, now),
    'Hours must be more than 0',
  )
  assert.equal(
    otEntryError({ ...good, hours: '0' }, now),
    'Hours must be more than 0',
  )
  assert.equal(
    otEntryError({ ...good, hours: '49' }, now),
    'Hours must be between 0 and 48',
  )
  assert.equal(
    otEntryError({ ...good, kind: 'VACATION' }, now),
    'Pick a kind of OT',
  )
  assert.equal(
    otEntryError({ ...good, startTime: '7am' }, now),
    'Start time must be 24-hour HH:MM',
  )
  assert.equal(
    otEntryError({ ...good, note: 'x'.repeat(201) }, now),
    'Note is too long (200 characters max)',
  )
})

test('request body', () => {
  assert.deepEqual(
    otEntryRequest({
      userId: '7',
      workDate: ' 2026-11-30 ',
      hours: '3.5',
      kind: 'HOLDOVER',
      note: ' late relief ',
    }),
    {
      hours: 3.5,
      kind: 'HOLDOVER',
      note: 'late relief',
      startTime: '',
      userId: 7,
      workDate: '2026-11-30',
    },
  )
})

test('breakdown skips zero parts', () => {
  assert.equal(
    breakdown({ otMinutes: 1440, forcedMinutes: 360, holdMinutes: 210 }),
    'OT 24 · Forced 6 · Hold 3.5',
  )
  assert.equal(
    breakdown({ otMinutes: 0, forcedMinutes: 0, holdMinutes: 210 }),
    'Hold 3.5',
  )
  assert.equal(breakdown({}), '')
})

test('#1 log: email status labels', async () => {
  const { topEmailInfo } = await import('../src/crewtak/forceListRules.js')
  assert.equal(topEmailInfo(''), null)
  assert.equal(topEmailInfo(undefined), null)
  assert.equal(topEmailInfo('sent').label, 'Emailed')
  assert.equal(topEmailInfo('off').label, 'Email off')
  assert.equal(topEmailInfo('no email').label, 'No email on file')
  assert.equal(topEmailInfo('first entry').label, 'Starting point')
  assert.equal(topEmailInfo('failed: dial tcp').color, 'danger')
  assert.equal(
    topEmailInfo('not sent: the server has no email settings').label,
    'Not emailed: no server email settings',
  )
})

test('#1 log: change text and time', async () => {
  const { topChangeText, formatChangedAt } =
    await import('../src/crewtak/forceListRules.js')
  assert.equal(topChangeText({ name: 'Amy' }), '')
  assert.equal(
    topChangeText({ name: 'Bob', prevName: 'Amy', prevMinutes: 750 }),
    'after Amy (12.5 h)',
  )
  assert.equal(formatChangedAt('nope'), '')
  assert.match(formatChangedAt('2026-12-09T14:17:00Z'), /Dec 9/)
})
