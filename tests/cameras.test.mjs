import assert from 'node:assert/strict'
import test from 'node:test'

import {
  cameraName,
  milesLabel,
  searchCameras,
  viewLabel,
} from '../src/crewtak/cameras.js'

const cams = [
  { id: 3, location: 'I-41 at County A', roadway: 'I-41' },
  { id: 4, location: 'WIS 441 at Oneida St', roadway: 'WIS 441' },
]

test('search matches words in any order, ignoring case', () => {
  assert.deepEqual(
    searchCameras(cams, 'county A 41').map(c => c.id),
    [3],
  )
  assert.equal(searchCameras(cams, '  ').length, 2)
  assert.equal(searchCameras(cams, 'packerland').length, 0)
})

test('labels', () => {
  assert.equal(milesLabel(4.6), '4.6 mi')
  assert.equal(milesLabel(undefined), '')
  assert.equal(cameraName({ location: '', roadway: 'I-41' }), 'I-41')
  assert.equal(viewLabel({ description: '' }, 1), 'View 2')
})
