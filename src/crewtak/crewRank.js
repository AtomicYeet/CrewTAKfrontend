// CrewTAK: rank, qualifications and hire date for each crew login, set on
// Settings → Crew Users.
//
// - Rank (one): what the person *is*.
// - Qualifications (several): which seats they can fill. Staffing will count
//   qualifications, not rank (e.g. an Ops member with ARFF certs).
// - Hire date (YYYY-MM-DD): drives the read-only seniority list.
//
// Codes are stored by the backend; keep both lists in step with CrewRanks /
// CrewQualifications in internal/user/model/model.go. Labels can change
// freely. Later these lists move to a settings page.

export const CREW_RANKS = [
  { value: 'PROBIE', label: 'Probie' },
  { value: 'FIREFIGHTER', label: 'Firefighter' },
  { value: 'DRIVER_OPERATOR', label: 'Driver Operator' },
  { value: 'ACTING_OFFICER', label: 'Acting Officer' },
  { value: 'CAPTAIN', label: 'Captain' },
  { value: 'CHIEF', label: 'Chief' },
  { value: 'OPS', label: 'Ops' },
  { value: 'OPS_LEAD', label: 'Ops Lead' },
]

export const CREW_QUALIFICATIONS = [
  { value: 'ARFF_FF', label: 'ARFF Firefighter', short: 'ARFF FF' },
  { value: 'DO_ARFF', label: 'Driver Operator ARFF', short: 'D/O ARFF' },
  { value: 'DO_PUMPER', label: 'Driver Operator Pumper', short: 'D/O Pumper' },
  { value: 'ACTING_OFFICER', label: 'Acting Officer', short: 'Acting Officer' },
  { value: 'CAPTAIN', label: 'Captain', short: 'Captain' },
  { value: 'CHIEF', label: 'Chief', short: 'Chief' },
  { value: 'EMT', label: 'EMT', short: 'EMT' },
]

export const crewRankLabel = value =>
  CREW_RANKS.find(r => r.value === (value || '').toUpperCase())?.label || ''

export const qualificationInfo = value =>
  CREW_QUALIFICATIONS.find(q => q.value === (value || '').toUpperCase()) || null

// Accepts the list from /users/subaccounts or the comma-separated string from
// /circles/members, and returns known codes in display order.
export const parseQualifications = quals => {
  const list = Array.isArray(quals)
    ? quals
    : String(quals || '')
        .split(',')
        .map(q => q.trim())
  const want = new Set(list.map(q => String(q).toUpperCase()))
  return CREW_QUALIFICATIONS.map(q => q.value).filter(v => want.has(v))
}

// Adds or removes one qualification, keeping display order.
export const toggleQualification = (quals, value) => {
  const current = parseQualifications(quals)
  const next = current.includes(value)
    ? current.filter(q => q !== value)
    : [...current, value]
  return parseQualifications(next)
}

const HIRE_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/

// Parses a YYYY-MM-DD hire date into a local Date (no time-zone shift), or
// null when empty or invalid.
export const parseHireDate = value => {
  const m = HIRE_DATE_RE.exec(String(value || '').trim())
  if (!m) return null
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])]
  const date = new Date(y, mo - 1, d)
  if (
    date.getFullYear() !== y ||
    date.getMonth() !== mo - 1 ||
    date.getDate() !== d
  ) {
    return null
  }
  return date
}

// "Jun 2, 2014"
export const formatHireDate = value => {
  const date = parseHireDate(value)
  if (!date) return ''
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

// Whole years and months of service as of `now`: "12 yrs 5 mo", "8 mo",
// "< 1 mo". Empty for a missing or future date.
export const serviceLength = (value, now = new Date()) => {
  const start = parseHireDate(value)
  if (!start || start > now) return ''
  let months =
    (now.getFullYear() - start.getFullYear()) * 12 +
    (now.getMonth() - start.getMonth())
  if (now.getDate() < start.getDate()) months -= 1
  const years = Math.floor(months / 12)
  const rest = months % 12
  if (years === 0 && rest === 0) return '< 1 mo'
  const parts = []
  if (years > 0) parts.push(`${years} yr${years === 1 ? '' : 's'}`)
  if (rest > 0) parts.push(`${rest} mo`)
  return parts.join(' ')
}

const memberName = m => m.displayName || m.username || ''

// Seniority list from the crew members list: everyone with a hire date,
// earliest first (ties by name), numbered from 1. People without a hire date
// come back separately so an admin can see who still needs one. The original
// account owner (userType 0, APSadmin) isn't a crew member and is left out.
export const buildSeniorityList = members => {
  const seen = new Set()
  const people = (members || []).filter(m => {
    if (!m || m.userType === 0 || m.isActive === false) return false
    const id = m.userId ?? m.id
    if (id != null) {
      if (seen.has(id)) return false
      seen.add(id)
    }
    return true
  })
  const byName = (a, b) => memberName(a).localeCompare(memberName(b))
  const dated = people
    .filter(m => parseHireDate(m.hireDate))
    .sort(
      (a, b) =>
        parseHireDate(a.hireDate) - parseHireDate(b.hireDate) || byName(a, b),
    )
    .map((m, i) => ({ ...m, seniority: i + 1 }))
  const undated = people.filter(m => !parseHireDate(m.hireDate)).sort(byName)
  return { dated, undated }
}
