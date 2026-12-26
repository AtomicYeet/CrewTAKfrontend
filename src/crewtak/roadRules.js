// Wall display Roads panel: what to show, with no imports so the tests can
// run it directly (tests/roads.test.mjs). The server already keeps only what
// matters near the airport (backend: internal/crewtak/roads/wisdot).

// The board has room for a few (one fewer when winter conditions are listed
// too); the rest are counted ("+2 more").
export const MAX_EVENTS = 3

const EVENT_LABELS = { closure: 'Road closed', incident: 'Incident' }

export const eventLabel = event =>
  event?.fullClosure && event.kind === 'incident'
    ? 'Incident · road closed'
    : EVENT_LABELS[event?.kind] || 'Road'

// "I-41 Northbound"; 511WI's "Unknown" says nothing, so it's left off.
export const eventRoad = event =>
  [
    event?.roadway,
    ['', 'none', 'unknown'].includes((event?.direction || '').toLowerCase())
      ? null
      : event.direction,
  ]
    .filter(Boolean)
    .join(' ')

// What the panel shows, or null to leave it off the board: no key, nothing
// to report, or still loading for the first time.
export const roadsToShow = data => {
  if (!data?.configured) return null
  const { events, winter } = data
  const down = [events, winter].some(p => !p?.available && !p?.loading)
  const list = events?.available ? events.list : []
  const conditions = winter?.available ? winter.list : []
  if (!list.length && !conditions.length && !down) return null
  const room = conditions.length ? MAX_EVENTS - 1 : MAX_EVENTS
  return {
    conditions,
    events: list.slice(0, room),
    more: Math.max(0, list.length - room),
    // Which half can't be checked, so an empty panel isn't read as "clear".
    notice: down
      ? !events?.available && !winter?.available
        ? '511WI is unavailable: road conditions unknown'
        : !events?.available
          ? 'Incidents unavailable from 511WI'
          : 'Winter road conditions unavailable from 511WI'
      : null,
  }
}

// Minutes since the older of the lists on show was fetched.
export const roadsAge = (data, now) => {
  const times = [data?.events, data?.winter]
    .filter(p => p?.available && p.fetchedAt)
    .map(p => new Date(p.fetchedAt).getTime())
  if (!times.length) return null
  return Math.max(0, Math.round((now.getTime() - Math.min(...times)) / 60000))
}
