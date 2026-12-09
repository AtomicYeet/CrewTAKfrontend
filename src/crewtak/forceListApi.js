import { useQuery } from '@tanstack/react-query'

import { apiClient } from '@/utils/ApiClient'

import { otEntryRequest } from './forceListRules'

// Server calls for the force list and OT log (Schedule module). Backend:
// internal/crewtak/schedule.

export const FORCE_LIST_KEY = ['crewtakForceList']
export const OT_LOG_KEY = ['crewtakOtLog']
export const TOP_LOG_KEY = ['crewtakForceTopLog']
export const SCHEDULE_SETTINGS_KEY = ['crewtakScheduleSettings']

const errorFrom = async (resp, fallback) => {
  try {
    return (await resp.json()).error || fallback
  } catch {
    return fallback
  }
}

const getJson = async (path, fallback) => {
  const resp = await apiClient.get(path)
  if (!resp.ok) throw new Error(await errorFrom(resp, fallback))
  return (await resp.json()).res
}

// { year, date, onDuty, rows, nextForced, testEntries, canManage }
export const fetchForceList = date =>
  getJson(
    `/crewtak/schedule/forcelist${date ? `?date=${encodeURIComponent(date)}` : ''}`,
    'Could not load the force list',
  )

export const fetchOtLog = async year =>
  (await getJson(
    `/crewtak/schedule/ot${year ? `?year=${year}` : ''}`,
    'Could not load the OT log',
  )) || []

export const saveOtEntry = async fields => {
  const resp = await apiClient.post(
    '/crewtak/schedule/ot',
    JSON.stringify(otEntryRequest(fields)),
  )
  if (!resp.ok) throw new Error(await errorFrom(resp, 'Could not save'))
  return resp.json()
}

export const deleteOtEntry = async id => {
  const resp = await apiClient.delete(`/crewtak/schedule/ot/${id}`)
  if (!resp.ok) throw new Error(await errorFrom(resp, 'Could not delete'))
  return resp.json()
}

export const loadTestData = async () => {
  const resp = await apiClient.post('/crewtak/schedule/test-data', '{}')
  if (!resp.ok)
    throw new Error(await errorFrom(resp, 'Could not load test data'))
  return resp.json()
}

export const clearTestData = async () => {
  const resp = await apiClient.delete('/crewtak/schedule/test-data')
  if (!resp.ok)
    throw new Error(await errorFrom(resp, 'Could not clear test data'))
  return resp.json()
}

// { res: [{ id, year, userId, name, minutes, prevName, prevMinutes,
//   changedAt, emailStatus }], year, canManage } — newest first.
export const fetchTopLog = async year => {
  const resp = await apiClient.get(
    `/crewtak/schedule/top-log${year ? `?year=${year}` : ''}`,
  )
  if (!resp.ok)
    throw new Error(await errorFrom(resp, 'Could not load the #1 log'))
  return resp.json()
}

// { emailTop, emailReady, canEdit }
export const fetchScheduleSettings = () =>
  getJson('/crewtak/schedule/settings', 'Could not load Schedule settings')

export const saveScheduleSettings = async settings => {
  const resp = await apiClient.put(
    '/crewtak/schedule/settings',
    JSON.stringify(settings),
  )
  if (!resp.ok) throw new Error(await errorFrom(resp, 'Could not save'))
  return (await resp.json()).res
}

export const useTopLog = year =>
  useQuery({
    queryKey: [...TOP_LOG_KEY, year || 'current'],
    queryFn: () => fetchTopLog(year),
  })

export const useScheduleSettings = () =>
  useQuery({ queryKey: SCHEDULE_SETTINGS_KEY, queryFn: fetchScheduleSettings })

export const useForceList = date =>
  useQuery({
    queryKey: [...FORCE_LIST_KEY, date || 'default'],
    queryFn: () => fetchForceList(date),
  })

export const useOtLog = year =>
  useQuery({
    queryKey: [...OT_LOG_KEY, year || 'current'],
    queryFn: () => fetchOtLog(year),
  })
