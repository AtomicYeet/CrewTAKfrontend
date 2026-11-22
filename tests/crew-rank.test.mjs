import assert from 'node:assert/strict'
import test from 'node:test'

import {
  buildSeniorityList,
  crewRankLabel,
  parseHireDate,
  parseQualifications,
  serviceLength,
  toggleQualification,
} from '../src/crewtak/crewRank.js'

test('rank labels', () => {
  assert.equal(crewRankLabel('CAPTAIN'), 'Captain')
  assert.equal(crewRankLabel('ops_lead'), 'Ops Lead')
  assert.equal(crewRankLabel(''), '')
  assert.equal(crewRankLabel('LIEUTENANT'), '')
})

test('qualifications parse from list or string, in display order', () => {
  assert.deepEqual(parseQualifications('EMT,ARFF_FF'), ['ARFF_FF', 'EMT'])
  assert.deepEqual(parseQualifications(['do_pumper', 'DO_ARFF', 'BOGUS']), [
    'DO_ARFF',
    'DO_PUMPER',
  ])
  assert.deepEqual(parseQualifications(''), [])
  assert.deepEqual(parseQualifications(null), [])
})

test('toggling a qualification adds or removes it', () => {
  assert.deepEqual(toggleQualification(['EMT'], 'ARFF_FF'), ['ARFF_FF', 'EMT'])
  assert.deepEqual(toggleQualification(['ARFF_FF', 'EMT'], 'EMT'), ['ARFF_FF'])
})

test('hire dates must be real YYYY-MM-DD dates', () => {
  assert.ok(parseHireDate('2014-06-02'))
  assert.equal(parseHireDate('2014-02-30'), null)
  assert.equal(parseHireDate('06/02/2014'), null)
  assert.equal(parseHireDate(''), null)
})

test('length of service', () => {
  const now = new Date(2026, 10, 22) // 22 Nov 2026
  assert.equal(serviceLength('2014-06-02', now), '12 yrs 5 mo')
  assert.equal(serviceLength('2025-11-22', now), '1 yr')
  assert.equal(serviceLength('2026-03-23', now), '7 mo')
  assert.equal(serviceLength('2026-11-10', now), '< 1 mo')
  assert.equal(serviceLength('2027-01-01', now), '')
  assert.equal(serviceLength('', now), '')
})

test('seniority list: earliest hire first, ties by name, owner left out', () => {
  const members = [
    { userId: 1, userType: 0, username: 'apsadmin', hireDate: '' },
    { userId: 2, userType: 1, displayName: 'Steven', hireDate: '2018-04-01' },
    { userId: 3, userType: 1, displayName: 'Michael', hireDate: '2012-09-15' },
    { userId: 4, userType: 1, displayName: 'Alex', hireDate: '2018-04-01' },
    { userId: 5, userType: 1, displayName: 'Zed', hireDate: '' },
    { userId: 3, userType: 1, displayName: 'Michael', hireDate: '2012-09-15' },
  ]
  const { dated, undated } = buildSeniorityList(members)
  assert.deepEqual(
    dated.map(m => [m.seniority, m.displayName]),
    [
      [1, 'Michael'],
      [2, 'Alex'],
      [3, 'Steven'],
    ],
  )
  assert.deepEqual(
    undated.map(m => m.displayName),
    ['Zed'],
  )
})
