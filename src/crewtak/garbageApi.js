import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { apiClient } from '@/utils/ApiClient'

import { upload } from './documentsApi'
import { arrivalFields } from './garbageRules'

// Server calls for the Regulated Garbage module.
// Backend: internal/crewtak/garbage/garbage.go.

export const GARBAGE_QUERY_KEY = ['crewtakGarbage']

const call = async (method, path, body, fallback) => {
  const payload = body === undefined ? undefined : JSON.stringify(body)
  const resp =
    method === 'get' || method === 'delete'
      ? await apiClient[method](path)
      : await apiClient[method](path, payload)
  if (!resp?.ok) {
    const problem = await resp?.json().catch(() => null)
    throw new Error(problem?.error || fallback)
  }
  return resp.json()
}

// Dates for the page; every change below returns the same body.
const parse = body => ({
  arrivals: (body.res || []).map(a => ({
    ...a,
    arrival: new Date(a.arrivalAt),
    done: new Date(a.doneAt),
  })),
  canEditSettings: Boolean(body.canEditSettings),
  doneAfterHours: body.doneAfterHours,
})

export const useGarbage = () =>
  useQuery({
    queryFn: async () =>
      parse(
        await call(
          'get',
          '/crewtak/garbage',
          undefined,
          'Could not load regulated garbage',
        ),
      ),
    queryKey: GARBAGE_QUERY_KEY,
    refetchInterval: 60 * 1000,
  })

// A change that returns the updated list.
export const useGarbageChange = (fn, options = {}) => {
  const queryClient = useQueryClient()
  return useMutation({
    ...options,
    mutationFn: async input => parse(await fn(input)),
    onSuccess: data => {
      queryClient.setQueryData(GARBAGE_QUERY_KEY, data)
      options.onSuccess?.(data)
    },
  })
}

export const uploadGarbageFile = ({ file, id }) => {
  const form = new FormData()
  form.append('file', file, file.name)
  return upload(`/crewtak/garbage/${id}/file`, form)
}

// Saves the add form's rows together (all or none), then uploads their files.
// Returns the rows whose file didn't make it; those arrivals are still saved.
export const createArrivals = async rows => {
  const { ids } = await call(
    'post',
    '/crewtak/garbage',
    { events: rows.map(arrivalFields) },
    'Could not save',
  )
  const failed = []
  for (const [i, row] of rows.entries()) {
    if (!row.file) continue
    try {
      await uploadGarbageFile({ file: row.file, id: ids[i] })
    } catch (err) {
      failed.push({ error: err.message, origin: row.origin.trim() })
    }
  }
  return failed
}

export const updateArrival = ({ id, row }) =>
  call('put', `/crewtak/garbage/${id}`, arrivalFields(row), 'Could not save')

export const deleteArrival = id =>
  call('delete', `/crewtak/garbage/${id}`, undefined, 'Could not delete')

export const setArrivalDone = ({ done, id }) =>
  call('post', `/crewtak/garbage/${id}/done`, { done }, 'Could not save')

export const deleteGarbageFile = id =>
  call(
    'delete',
    `/crewtak/garbage/${id}/file`,
    undefined,
    'Could not remove the file',
  )

export const saveGarbageSettings = doneAfterHours =>
  call('put', '/crewtak/garbage-settings', { doneAfterHours }, 'Could not save')
