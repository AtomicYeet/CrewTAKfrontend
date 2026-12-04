// Contacts (Resources → Contacts): the station phone book. A contact has a
// name, any number of phone numbers (each with an optional typed description
// like "Cell" or "Office") and an email. Plain helpers with no imports so
// they can be tested with `node --test`. The checks mirror the backend's
// normalizeContact (internal/crewtak/resources/contact_fields.go); keep the
// two in step.

const MAX_NAME = 100
const MAX_PHONE = 40
const MAX_EMAIL = 254
const MIN_PHONE_DIGITS = 3
// Phones per contact and the length of each one's typed description.
export const MAX_PHONES = 10
export const MAX_PHONE_LABEL = 30
const PHONE_CHARS = /^[0-9 +().\-/#*,extEXT]*$/

const collapseSpaces = s =>
  String(s || '')
    .trim()
    .replace(/\s+/g, ' ')

export const phoneDigits = phone => String(phone || '').replace(/\D/g, '')

// A contact's numbers as [{ number, label }]. Older contacts (and older
// callers) only have the single `phone`.
export const contactPhones = contact => {
  if (Array.isArray(contact?.phones) && contact.phones.length)
    return contact.phones
  return contact?.phone ? [{ label: '', number: contact.phone }] : []
}

// Tidies what was typed: spaces collapsed, email lowercased, phone rows left
// completely empty dropped. `phones` is the form's list; `phone` (one number)
// is still accepted when there's no list.
export const normalizeContact = ({ email, name, phone, phones } = {}) => {
  const rows = Array.isArray(phones)
    ? phones
    : phone && String(phone).trim()
      ? [{ label: '', number: phone }]
      : []
  return {
    email: String(email || '')
      .trim()
      .toLowerCase(),
    name: collapseSpaces(name),
    phones: rows
      .map(r => ({
        label: collapseSpaces(r?.label),
        number: collapseSpaces(r?.number),
      }))
      .filter(r => r.number || r.label),
  }
}

export const isValidEmail = email => {
  if (!email || email.length > MAX_EMAIL) return false
  const m = /^[^\s@<>()",;:]+@([^\s@<>()",;:]+)$/.exec(email)
  return Boolean(m && m[1].includes('.') && !m[1].startsWith('.'))
}

const phoneError = number => {
  if (!PHONE_CHARS.test(number))
    return "That phone number has characters it shouldn't"
  if (phoneDigits(number).length < MIN_PHONE_DIGITS)
    return 'That phone number is too short'
  if (number.length > MAX_PHONE)
    return 'Phone number can be at most 40 characters'
  return null
}

// Returns an error message, or null if the contact is fine to save.
export const contactError = input => {
  const { email, name, phones } = normalizeContact(input)
  if (!name) return 'Enter a name'
  if (name.length > MAX_NAME) return 'Name can be at most 100 characters'
  if (!phones.length && !email) return 'Add a phone number or an email'
  if (phones.length > MAX_PHONES)
    return `A contact can have at most ${MAX_PHONES} phone numbers`
  for (const [i, p] of phones.entries()) {
    const prefix = phones.length > 1 ? `Phone ${i + 1}: ` : ''
    if (!p.number) return `${prefix}Enter the number for ${p.label}`
    const problem = phoneError(p.number)
    if (problem) return prefix + problem
    if ([...p.label].length > MAX_PHONE_LABEL)
      return `${prefix}Descriptions can be at most ${MAX_PHONE_LABEL} characters`
  }
  if (email && !isValidEmail(email))
    return "That email address doesn't look right"
  return null
}

// Splits "920-555-0100 ext 12" into the number and its extension.
const splitExtension = phone => {
  const m = /^(.*?)\s*(?:ext\.?|x|#)\s*(\d+)\s*$/i.exec(phone || '')
  return m ? { ext: m[2], main: m[1] } : { ext: '', main: phone || '' }
}

// US numbers shown the same way everywhere: (920) 555-0142, with a leading 1
// dropped and any extension kept. Anything else is shown as typed.
export const formatPhone = phone => {
  const { ext, main } = splitExtension(collapseSpaces(phone))
  let d = phoneDigits(main)
  if (d.length === 11 && d.startsWith('1')) d = d.slice(1)
  if (d.length !== 10 || /[^0-9 ().\-]/.test(main.replace(/^\+?1\s*/, '')))
    return collapseSpaces(phone)
  const pretty = `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}`
  return ext ? `${pretty} ext ${ext}` : pretty
}

// tel: link that dials the number (and the extension after a pause).
export const telHref = phone => {
  const { ext, main } = splitExtension(collapseSpaces(phone))
  const plus = main.trim().startsWith('+') ? '+' : ''
  const d = phoneDigits(main)
  if (!d) return null
  return `tel:${plus}${d}${ext ? `,${ext}` : ''}`
}

// Search across name, email, phone descriptions and numbers (digits match
// however they're written).
export const contactMatches = (contact, query) => {
  const q = collapseSpaces(query).toLowerCase()
  if (!q) return true
  const name = (contact.name || '').toLowerCase()
  const email = (contact.email || '').toLowerCase()
  if (name.includes(q) || email.includes(q)) return true
  const phones = contactPhones(contact)
  if (phones.some(p => (p.label || '').toLowerCase().includes(q))) return true
  const qd = phoneDigits(q)
  if (qd.length >= 3 && /^[\d\s().\-+]+$/.test(q))
    return phones.some(p => phoneDigits(p.number).includes(qd))
  return false
}

export const sortContacts = list =>
  [...(list || [])].sort((a, b) => {
    const an = (a.name || '').toLowerCase()
    const bn = (b.name || '').toLowerCase()
    if (an !== bn) return an < bn ? -1 : 1
    return (a.id || 0) - (b.id || 0)
  })
