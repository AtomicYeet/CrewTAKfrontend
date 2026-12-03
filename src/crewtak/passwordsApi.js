import { useQuery } from '@tanstack/react-query'

import { apiClient } from '@/utils/ApiClient'

import { normalizeSecretEntry, sortSecrets } from './passwords'

// Server calls for Passwords & PINs blocks.
// Backend: internal/crewtak/resources/secrets.go.

export const secretsQueryKey = block => ['crewtakSecrets', block]
export const secretViewsQueryKey = block => ['crewtakSecretViews', block]

const errorFrom = async (resp, fallback) => {
  if (!resp) return fallback
  try {
    return (await resp.json()).error || fallback
  } catch {
    return fallback
  }
}

// The list never includes the passwords themselves.
export const fetchSecrets = async block => {
  const resp = await apiClient.get(
    `/crewtak/secrets?block=${encodeURIComponent(block)}`,
  )
  if (!resp?.ok)
    throw new Error(await errorFrom(resp, 'Could not load entries'))
  const body = await resp.json()
  return {
    block: body.block || null,
    canManage: Boolean(body.canManage),
    canSeeLog: Boolean(body.canSeeLog),
    entries: sortSecrets(body.res || []),
  }
}

export const useSecrets = block =>
  useQuery({
    queryFn: () => fetchSecrets(block),
    queryKey: secretsQueryKey(block),
    retry: 1,
  })

// Add (no id) or change an entry. An empty secret on edit keeps the old one.
export const saveSecret = async ({ block, id, ...fields }) => {
  const f = normalizeSecretEntry(fields)
  const resp = id
    ? await apiClient.put(`/crewtak/secrets/${id}`, JSON.stringify(f))
    : await apiClient.post('/crewtak/secrets', JSON.stringify({ ...f, block }))
  if (!resp?.ok) throw new Error(await errorFrom(resp, 'Could not save'))
  return resp.json()
}

export const deleteSecret = async id => {
  const resp = await apiClient.delete(`/crewtak/secrets/${id}`)
  if (!resp?.ok) throw new Error(await errorFrom(resp, 'Could not delete'))
  return resp.json()
}

// One password / PIN, fetched when the eye is tapped (the server logs it).
// Never cached.
export const revealSecret = async id => {
  const resp = await apiClient.post(`/crewtak/secrets/${id}/reveal`)
  if (!resp?.ok)
    throw new Error(await errorFrom(resp, 'Could not show the password'))
  const body = await resp.json()
  return body?.res?.secret ?? ''
}

export const fetchSecretViews = async block => {
  const resp = await apiClient.get(
    `/crewtak/secrets/views?block=${encodeURIComponent(block)}`,
  )
  if (!resp?.ok) throw new Error(await errorFrom(resp, 'Could not load the log'))
  return (await resp.json()).res || []
}

export const useSecretViews = (block, enabled) =>
  useQuery({
    enabled,
    queryFn: () => fetchSecretViews(block),
    queryKey: secretViewsQueryKey(block),
  })
