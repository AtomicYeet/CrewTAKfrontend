import { useQuery } from '@tanstack/react-query'
import moment from 'moment'

import { apiClient } from '@/utils/ApiClient'

import { doorLabel } from './awsRules'

// AWS events: one door held for a set window. Added (one or several rows at
// a time) and deleted on the AWS page (/aws); the wall display lists the ones
// in the current 48-hour tour, struck through once they've ended. Completed
// events are cleared by the server at shift change. Nothing here touches
// tasks.

// The doors and the earliest-start / latest-end window are set in AWS
// settings (/aws/settings, admins only) and come from the server. The rules
// that need no imports (door names, rows, the window check) are in
// ./awsRules so they can be tested with plain Node.
export * from './awsRules'

export const AWS_QUERY_KEY = ['crewtakAws']
const AWS_REFRESH_MS = 60 * 1000

const errorFrom = async (resp, fallback) => {
  try {
    return (await resp.json()).error || fallback
  } catch {
    return fallback
  }
}

export const fetchAwsEvents = async () => {
  const resp = await apiClient.get('/crewtak/aws')
  if (!resp.ok)
    throw new Error(await errorFrom(resp, 'Could not load AWS events'))
  const body = await resp.json()
  return (body.res || []).map(e => ({
    ...e,
    start: new Date(e.startAt),
    end: new Date(e.endAt),
  }))
}

// Saves one or more rows from the add form ({ door, start, end } each)
// together: if any row is refused, none are saved.
export const createAwsEvents = async rows => {
  const resp = await apiClient.post(
    '/crewtak/aws',
    JSON.stringify({
      events: rows.map(({ door, end, start }) => ({
        door,
        startAt: start.toISOString(),
        endAt: end.toISOString(),
      })),
    }),
  )
  if (!resp.ok) throw new Error(await errorFrom(resp, 'Could not save'))
  return resp.json()
}

export const deleteAwsEvent = async id => {
  const resp = await apiClient.delete(`/crewtak/aws/${id}`)
  if (!resp.ok) throw new Error(await errorFrom(resp, 'Could not delete'))
  return resp.json()
}

export const useAwsEvents = () =>
  useQuery({
    queryKey: AWS_QUERY_KEY,
    queryFn: fetchAwsEvents,
    refetchInterval: AWS_REFRESH_MS,
  })

// --- AWS settings: doors list and the earliest-start / latest-end window ---

export const AWS_SETTINGS_QUERY_KEY = ['crewtakAwsSettings']

const settingsCall = async (method, path, body, fallback) => {
  const url = `/crewtak/aws-settings${path}`
  const payload = body === undefined ? undefined : JSON.stringify(body)
  const resp =
    method === 'get'
      ? await apiClient.get(url)
      : await apiClient[method](url, payload)
  if (!resp.ok) throw new Error(await errorFrom(resp, fallback))
  return resp.json()
}

// { doors: [{ key, label, position, removed }], earliestStart, latestEnd,
//   canEditSettings }
export const fetchAwsSettings = () =>
  settingsCall('get', '', undefined, 'Could not load AWS settings')

export const useAwsSettings = () =>
  useQuery({
    queryKey: AWS_SETTINGS_QUERY_KEY,
    queryFn: fetchAwsSettings,
    refetchInterval: 5 * 60 * 1000,
  })

// Names doors from the crew's list (falls back to the starting names while
// it loads, then to the key).
export const useDoorLabel = () => {
  const { data } = useAwsSettings()
  const doors = data?.doors
  return key => doorLabel(key, doors)
}

export const saveAwsWindow = ({ earliestStart, latestEnd }) =>
  settingsCall(
    'put',
    '',
    { earliestStart, latestEnd },
    'Could not save the times',
  )

export const addAwsDoor = label =>
  settingsCall('post', '/doors', { label }, 'Could not add the door')

export const renameAwsDoor = ({ key, label }) =>
  settingsCall(
    'put',
    `/doors/${encodeURIComponent(key)}`,
    { label },
    'Could not rename the door',
  )

export const removeAwsDoor = key =>
  settingsCall(
    'delete',
    `/doors/${encodeURIComponent(key)}`,
    undefined,
    'Could not remove the door',
  )

export const reorderAwsDoors = keys =>
  settingsCall('post', '/doors/order', { keys }, 'Could not save the order')

// Station-style 24-hour time: 1615.
export const fmtAwsTime = date => moment(date).format('HHmm')

// "45m", "1h", "1h 30m".
export const fmtDuration = ms => {
  if (!(ms > 0)) return '—'
  const minutes = Math.round(ms / 60000)
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  if (!h) return `${m}m`
  return m ? `${h}h ${String(m).padStart(2, '0')}m` : `${h}h`
}

export const awsStatus = (event, now) => {
  if (event.end <= now) return 'done'
  if (event.start <= now) return 'active'
  return 'upcoming'
}

// Events overlapping the tour `bounds` ({ start, end }), each tagged with the
// shift day (1 or 2) it starts on. Ones that started before the tour (running
// across shift change) count as Day 1.
export const eventsInTour = (events, bounds) => {
  if (!bounds) return []
  const day2 = moment(bounds.start).add(1, 'day').toDate()
  return (events || [])
    .filter(e => e.end > bounds.start && e.start < bounds.end)
    .map(e => ({ ...e, shiftDay: e.start >= day2 ? 2 : 1 }))
}
