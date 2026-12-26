import assert from 'node:assert/strict'
import test from 'node:test'

import {
  entryText,
  foundText,
  sectionLines,
  shiftDates,
  timeSpan,
  whoWorked,
} from '../src/crewtak/shiftHistoryRules.js'

const at = (d, h, m = 0) => new Date(2026, 10, d, h, m).toISOString()

const entries = [
  {
    id: 1,
    kind: 'phone',
    label: "Captain's",
    name: 'Steven',
    userId: 1,
    startAt: at(7, 7, 10),
    endAt: at(7, 20),
  },
  {
    id: 2,
    kind: 'phone',
    label: "Captain's",
    name: 'Michael',
    userId: 2,
    startAt: at(7, 23, 30),
    endAt: at(8, 3),
  },
  { id: 3, kind: 'phone', label: 'Ops', name: 'Zed', userId: 5 },
  {
    id: 4,
    day: 2,
    kind: 'watch',
    label: '3a – 7a',
    name: 'Michael',
    userId: 2,
  },
  {
    id: 5,
    day: 1,
    kind: 'watch',
    label: '8p – 1130p',
    name: 'Steven',
    userId: 1,
  },
  {
    id: 6,
    day: 1,
    kind: 'garbage',
    label: 'GDL',
    name: 'Todd',
    userId: 9,
    note: 'two bags',
    startAt: at(7, 16, 15),
    endAt: at(7, 17),
  },
  {
    id: 7,
    day: 2,
    kind: 'ot',
    label: 'OT Forced',
    minutes: 1440,
    name: 'anna',
    note: '',
    userId: 3,
  },
  { id: 8, day: 1, kind: 'dinner', label: 'Dinner', name: 'Cook', userId: 7 },
  { id: 9, day: 1, kind: 'dinner', label: 'Dinner', name: '', note: 'Tacos' },
]

test('who worked: assignments and OT, not cooks or garbage taps', () => {
  assert.deepEqual(whoWorked(entries), [
    { name: 'anna', ot: 1440 },
    { name: 'Michael', ot: 0 },
    { name: 'Steven', ot: 0 },
    { name: 'Zed', ot: 0 },
  ])
})

test('lines: a phone that changed hands shares one, watches go by day', () => {
  const phones = sectionLines(entries, 'phone')
  assert.deepEqual(
    phones.map(l => [l.label, l.items.map(i => `${i.value} ${i.note}`)]),
    [
      ["Captain's", ['Steven Sat 0710–2000', 'Michael Sat 2330–Sun 0300']],
      ['Ops', ['Zed ']],
    ],
  )
  assert.deepEqual(
    sectionLines(entries, 'watch').map(l => l.label),
    ['Day 1 · 8p – 1130p', 'Day 2 · 3a – 7a'],
  )
  assert.deepEqual(
    sectionLines(entries, 'dinner')[0].items.map(i => i.value),
    ['Cook', 'Tacos'],
  )
  assert.deepEqual(sectionLines(entries, 'aws'), [])
})

test('garbage and OT text', () => {
  assert.deepEqual(entryText(entries[5]), {
    label: 'Day 1 · Sat 1615',
    note: 'two bags · Done Sat 1700 by Todd',
    value: 'GDL',
  })
  assert.equal(entryText(entries[6]).note, 'OT Forced 24 h')
})

test('dates and counts', () => {
  assert.equal(
    shiftDates({ endAt: at(9, 7), startAt: at(7, 7) }),
    'Sat 7 Nov – Mon 9 Nov 2026',
  )
  assert.equal(timeSpan(null, null), '')
  assert.equal(foundText({ hits: 0, total: 1 }), '1 shift')
  assert.equal(foundText({ hits: 3, total: 2 }), '2 shifts · 3 matches')
})
