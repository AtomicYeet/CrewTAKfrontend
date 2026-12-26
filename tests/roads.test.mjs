import assert from 'node:assert/strict'
import test from 'node:test'

import {
  eventLabel,
  eventRoad,
  roadsAge,
  roadsToShow,
} from '../src/crewtak/roadRules.js'

const part = (list = [], extra = {}) => ({ available: true, list, ...extra })
const down = { available: false, list: [], loading: false }
const loading = { available: false, list: [], loading: true }

test('stays off the board with nothing to report', () => {
  assert.equal(roadsToShow(undefined), null)
  assert.equal(roadsToShow({ configured: false }), null)
  assert.equal(
    roadsToShow({ configured: true, events: part(), winter: part() }),
    null,
  )
  assert.equal(
    roadsToShow({ configured: true, events: loading, winter: part() }),
    null,
  )
})

test('shows a few events and counts the rest', () => {
  const events = part([1, 2, 3, 4, 5].map(id => ({ id })))
  const show = roadsToShow({ configured: true, events, winter: part() })
  assert.equal(show.events.length, 3)
  assert.equal(show.more, 2)
  assert.equal(show.notice, null)
  const winter = part([{ condition: 'Completely Covered', roads: ['I-41'] }])
  const both = roadsToShow({ configured: true, events, winter })
  assert.equal(both.events.length, 2)
  assert.equal(both.more, 3)
})

test('says so when 511WI is down instead of looking clear', () => {
  const both = roadsToShow({ configured: true, events: down, winter: down })
  assert.match(both.notice, /unknown/)
  const one = roadsToShow({ configured: true, events: down, winter: part() })
  assert.match(one.notice, /^Incidents/)
  const other = roadsToShow({ configured: true, events: part(), winter: down })
  assert.match(other.notice, /^Winter/)
})

test('labels and age', () => {
  assert.equal(
    eventLabel({ fullClosure: true, kind: 'incident' }),
    'Incident · road closed',
  )
  assert.equal(
    eventLabel({ fullClosure: true, kind: 'closure' }),
    'Road closed',
  )
  assert.equal(eventRoad({ direction: 'Unknown', roadway: 'I-41' }), 'I-41')
  assert.equal(
    eventRoad({ direction: 'Northbound', roadway: 'I-41' }),
    'I-41 Northbound',
  )
  const now = new Date('2026-12-26T12:10:00Z')
  assert.equal(
    roadsAge(
      {
        events: part([], { fetchedAt: '2026-12-26T12:09:00Z' }),
        winter: part([], { fetchedAt: '2026-12-26T12:02:00Z' }),
      },
      now,
    ),
    8,
  )
  assert.equal(roadsAge({ events: down, winter: down }, now), null)
})
