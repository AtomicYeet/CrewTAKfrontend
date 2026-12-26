import assert from 'node:assert/strict'
import test from 'node:test'

import { apiKeyError, maskedKey } from '../src/crewtak/apiKeyRules.js'

test('domain and key are required, note is not', () => {
  assert.equal(apiKeyError({ domain: 'api.example.com', key: 'k' }), null)
  assert.match(apiKeyError({ key: 'k' }), /domain/)
  assert.match(apiKeyError({ domain: 'x.com' }), /API key/)
  assert.equal(apiKeyError({ domain: 'x.com' }, true), null)
  assert.match(apiKeyError({ domain: 'x.com', key: 'a b' }), /spaces/)
  assert.match(
    apiKeyError({ domain: 'x.com', key: 'k', note: 'n'.repeat(256) }),
    /255/,
  )
})

test('domains', () => {
  for (const domain of [
    'https://api.example.com/v2',
    'homeassistant:8123',
    '192.168.1.5:80',
  ])
    assert.equal(apiKeyError({ domain, key: 'k' }), null, domain)
  for (const domain of ['two words', 'ftp://example.com', 'https://'])
    assert.ok(apiKeyError({ domain, key: 'k' }), domain)
})

test('masked key', () => {
  assert.equal(maskedKey('7890'), '••••••••7890')
  assert.equal(maskedKey(''), '••••••••')
})
