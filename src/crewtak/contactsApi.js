import { useQuery } from '@tanstack/react-query'

import { apiClient } from '@/utils/ApiClient'

import { normalizeContact, sortContacts } from './contacts'

// Server calls for Resources → Contacts. Stored only in CrewTAK (not synced
// with any other address book). Backend: internal/crewtak/resources.

export const CONTACTS_QUERY_KEY = ['crewtakContacts']

const errorFrom = async (resp, fallback) => {
  try {
    return (await resp.json()).error || fallback
  } catch {
    return fallback
  }
}

// canManage: whether this person can add / edit / delete (set on the
// Contacts block in Resources → Module Settings).
export const fetchContacts = async () => {
  const resp = await apiClient.get('/crewtak/contacts')
  if (!resp.ok)
    throw new Error(await errorFrom(resp, 'Could not load contacts'))
  const body = await resp.json()
  return {
    canManage: body.canManage !== false,
    contacts: sortContacts(body.res || []),
  }
}

export const saveContact = async ({ id, ...fields }) => {
  const body = JSON.stringify(normalizeContact(fields))
  const resp = id
    ? await apiClient.put(`/crewtak/contacts/${id}`, body)
    : await apiClient.post('/crewtak/contacts', body)
  if (!resp.ok) throw new Error(await errorFrom(resp, 'Could not save'))
  return resp.json()
}

export const deleteContact = async id => {
  const resp = await apiClient.delete(`/crewtak/contacts/${id}`)
  if (!resp.ok) throw new Error(await errorFrom(resp, 'Could not delete'))
  return resp.json()
}

export const useContacts = () =>
  useQuery({ queryKey: CONTACTS_QUERY_KEY, queryFn: fetchContacts })
