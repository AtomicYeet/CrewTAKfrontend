// Settings → API Keys rules, no imports so they can be tested with plain Node
// (tests/api-keys.test.mjs). Keep in step with the backend's
// internal/crewtak/apikeys/rules.go.

export const MAX_DOMAIN = 200
export const MAX_API_KEY = 4000
export const MAX_KEY_NOTE = 255

const validDomain = domain => {
  if (/\s/.test(domain)) return false
  try {
    const url = new URL(domain.includes('://') ? domain : `https://${domain}`)
    return (
      ['http:', 'https:'].includes(url.protocol) &&
      Boolean(url.hostname) &&
      !url.username
    )
  } catch {
    return false
  }
}

// What's wrong with an entry, or null. When editing, an empty key keeps the
// stored one.
export const apiKeyError = ({ domain, key, note }, editing = false) => {
  const d = (domain || '').trim()
  const k = (key || '').trim()
  if (!d) return 'Enter the domain'
  if (d.length > MAX_DOMAIN)
    return `Domain can be at most ${MAX_DOMAIN} characters`
  if (!validDomain(d)) return 'Enter a domain like api.example.com'
  if (!k && !editing) return 'Enter the API key'
  if (/\s/.test(k)) return "API keys can't have spaces in them"
  if (k.length > MAX_API_KEY)
    return `API key can be at most ${MAX_API_KEY} characters`
  if ([...(note || '').trim()].length > MAX_KEY_NOTE)
    return `Note can be at most ${MAX_KEY_NOTE} characters`
  return null
}

// How a stored key shows in the list.
export const maskedKey = ending => `••••••••${ending || ''}`
