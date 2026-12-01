import { useQuery } from '@tanstack/react-query'

import { apiClient } from '@/utils/ApiClient'

import { normalizeItem, sortItems } from './shoppingList'

// Server calls for the Shopping List module. Backend:
// internal/crewtak/shopping.

export const SHOPPING_QUERY_KEY = ['crewtakShoppingList']

const errorFrom = async (resp, fallback) => {
  try {
    return (await resp.json()).error || fallback
  } catch {
    return fallback
  }
}

export const fetchShoppingList = async () => {
  const resp = await apiClient.get('/crewtak/shopping')
  if (!resp.ok)
    throw new Error(await errorFrom(resp, 'Could not load the shopping list'))
  const body = await resp.json()
  return sortItems(body.res || [])
}

export const saveShoppingItem = async ({ id, ...fields }) => {
  const body = JSON.stringify(normalizeItem(fields))
  const resp = id
    ? await apiClient.put(`/crewtak/shopping/${id}`, body)
    : await apiClient.post('/crewtak/shopping', body)
  if (!resp.ok) throw new Error(await errorFrom(resp, 'Could not save'))
  return resp.json()
}

export const deleteShoppingItem = async id => {
  const resp = await apiClient.delete(`/crewtak/shopping/${id}`)
  if (!resp.ok) throw new Error(await errorFrom(resp, 'Could not delete'))
  return resp.json()
}

export const useShoppingList = () =>
  useQuery({ queryKey: SHOPPING_QUERY_KEY, queryFn: fetchShoppingList })
