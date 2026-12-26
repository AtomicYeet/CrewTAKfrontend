// Rules for the Fire Extinguishers module, with no imports so they can be
// tested on their own (tests/extinguishers.test.mjs). Keep in step with the
// backend's internal/crewtak/extinguishers/rules.go.

export const MAX_ISSUE = 300

export const issueError = note => {
  const text = (note || '').trim().replace(/\s+/g, ' ')
  if (!text) return "Enter what's wrong"
  if ([...text].length > MAX_ISSUE)
    return `The issue can be at most ${MAX_ISSUE} characters`
  return null
}

// '2026-12' -> 'December 2026'
export const monthLabel = month => {
  const [y, m] = month.split('-').map(Number)
  return new Date(y, m - 1, 1).toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
  })
}

export const shiftMonth = (month, by) => {
  const [y, m] = month.split('-').map(Number)
  const d = new Date(y, m - 1 + by, 1)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}

// Areas by shift, each with how many are done.
export const groupAreas = areas =>
  ['A', 'B', 'C'].map(shift => {
    const list = areas.filter(a => a.shift === shift)
    return { areas: list, done: list.filter(a => a.check).length, shift }
  })

// What the shift on duty still has to inspect this month.
export const areasLeft = (areas, shift) =>
  (areas || []).filter(a => a.shift === shift && !a.check)

// 'Alex · Dec 26, 14:05 · by hand'
export const checkLine = check => {
  const at = new Date(check.at)
  const day = at.toLocaleDateString('en-US', { day: 'numeric', month: 'short' })
  const time = at.toTimeString().slice(0, 5)
  const how = check.source === 'aerosimple' ? 'Aerosimple' : 'by hand'
  return [check.by, `${day}, ${time}`, how].filter(Boolean).join(' · ')
}
