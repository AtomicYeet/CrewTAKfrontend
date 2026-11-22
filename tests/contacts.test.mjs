import assert from 'node:assert/strict'
import test from 'node:test'

import {
  contactError,
  contactMatches,
  formatPhone,
  isValidEmail,
  normalizeContact,
  sortContacts,
  telHref,
} from '../src/crewtak/contacts.js'

test('normalize tidies spaces and lowercases email', () => {
  assert.deepEqual(
    normalizeContact({
      email: ' Pam.Sanders@Example.COM ',
      name: '  Airport   Ops ',
      phone: ' (920)  555-0142 ',
    }),
    {
      email: 'pam.sanders@example.com',
      name: 'Airport Ops',
      phone: '(920) 555-0142',
    },
  )
})

test('contact errors match the backend rules', () => {
  assert.equal(contactError({ name: 'Ops', phone: '9205550142' }), null)
  assert.equal(contactError({ email: 'a@b.co', name: 'Pam' }), null)
  assert.equal(contactError({ name: 'Tower', phone: '4567' }), null)
  assert.equal(contactError({ name: 'V', phone: '+1 920.555.0199 x3' }), null)
  assert.match(contactError({ name: ' ', phone: '9205550142' }), /name/)
  assert.match(contactError({ name: 'Ghost' }), /phone number or an email/)
  assert.match(contactError({ name: 'S', phone: '12' }), /too short/)
  assert.match(contactError({ name: 'L', phone: 'call me 555' }), /characters/)
  assert.match(contactError({ name: 'L', phone: '9'.repeat(41) }), /40/)
  assert.match(contactError({ email: 'nope', name: 'B' }), /email/)
  assert.match(contactError({ email: 'pam@localhost', name: 'B' }), /email/)
  assert.match(contactError({ name: 'x'.repeat(101), phone: '555' }), /100/)
})

test('email check', () => {
  assert.ok(isValidEmail('tsa@example.gov'))
  assert.ok(!isValidEmail('Pam <pam@example.com>'))
  assert.ok(!isValidEmail('two@@example.com'))
  assert.ok(!isValidEmail(''))
})

test('US numbers format the same way, others are left as typed', () => {
  assert.equal(formatPhone('9205550142'), '(920) 555-0142')
  assert.equal(formatPhone('920.555.0142'), '(920) 555-0142')
  assert.equal(formatPhone('1-920-555-0142'), '(920) 555-0142')
  assert.equal(formatPhone('+1 (920) 555-0142'), '(920) 555-0142')
  assert.equal(formatPhone('920-555-0100 ext 12'), '(920) 555-0100 ext 12')
  assert.equal(formatPhone('920 555 0100 x12'), '(920) 555-0100 ext 12')
  assert.equal(formatPhone('4567'), '4567')
  assert.equal(formatPhone('+44 20 7946 0958'), '+44 20 7946 0958')
})

test('tel links dial digits, then the extension', () => {
  assert.equal(telHref('(920) 555-0142'), 'tel:9205550142')
  assert.equal(telHref('920-555-0100 ext 12'), 'tel:9205550100,12')
  assert.equal(telHref('+44 20 7946 0958'), 'tel:+442079460958')
  assert.equal(telHref(''), null)
})

test('search by name, email or phone digits', () => {
  const pam = {
    email: 'pam@laforce.example',
    name: 'Pam Sanders',
    phone: '(920) 555-0142',
  }
  assert.ok(contactMatches(pam, ''))
  assert.ok(contactMatches(pam, 'sanders'))
  assert.ok(contactMatches(pam, 'LAFORCE'))
  assert.ok(contactMatches(pam, '555-0142'))
  assert.ok(contactMatches(pam, '5550142'))
  assert.ok(!contactMatches(pam, '0143'))
  assert.ok(!contactMatches(pam, 'tsa'))
})

test('sorted by name, ignoring case', () => {
  const sorted = sortContacts([
    { id: 1, name: 'tsa' },
    { id: 2, name: 'Airport Ops' },
    { id: 4, name: 'Pam' },
    { id: 3, name: 'pam' },
  ])
  assert.deepEqual(
    sorted.map(c => c.id),
    [2, 3, 4, 1],
  )
})
