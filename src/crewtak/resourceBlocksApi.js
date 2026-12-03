import { useQuery } from '@tanstack/react-query'

import { apiClient } from '@/utils/ApiClient'

import { normalizeBlockFields } from './resourceBlocks'

// Server calls for Resources → Module Settings.
// Backend: internal/crewtak/resources/blocks.go.

export const BLOCKS_QUERY_KEY = ['crewtakResourceBlocks']

const errorFrom = async (resp, fallback) => {
  if (!resp) return fallback
  try {
    return (await resp.json()).error || fallback
  } catch {
    return fallback
  }
}

// Crew get the blocks they can open; admins and managers get every block
// (hidden ones too) plus canEditSettings.
export const fetchBlocks = async () => {
  const resp = await apiClient.get('/crewtak/resource-blocks')
  if (!resp?.ok)
    throw new Error(await errorFrom(resp, 'Could not load Resources'))
  const body = await resp.json()
  return {
    blocks: body.res || [],
    canEditSettings: Boolean(body.canEditSettings),
  }
}

export const useResourceBlocks = () =>
  useQuery({ queryFn: fetchBlocks, queryKey: BLOCKS_QUERY_KEY })

// Add a document library (key is null) or change a block.
export const saveBlock = async ({ key, kind = 'documents', ...fields }) => {
  // The type is only read when adding a block.
  const body = JSON.stringify({ ...normalizeBlockFields(fields, kind), kind })
  const resp = key
    ? await apiClient.put(
        `/crewtak/resource-blocks/${encodeURIComponent(key)}`,
        body,
      )
    : await apiClient.post('/crewtak/resource-blocks', body)
  if (!resp?.ok) throw new Error(await errorFrom(resp, 'Could not save'))
  return resp.json()
}

export const reorderBlocks = async keys => {
  const resp = await apiClient.post(
    '/crewtak/resource-blocks/order',
    JSON.stringify({ keys }),
  )
  if (!resp?.ok)
    throw new Error(await errorFrom(resp, 'Could not save the order'))
  return resp.json()
}

export const deleteBlock = async key => {
  const resp = await apiClient.delete(
    `/crewtak/resource-blocks/${encodeURIComponent(key)}`,
  )
  if (!resp?.ok) throw new Error(await errorFrom(resp, 'Could not delete'))
  return resp.json()
}
