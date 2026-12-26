import { useQuery } from '@tanstack/react-query'

import { apiClient } from '@/utils/ApiClient'

import { normalizeDocument, sortDocuments } from './documents'

// Server calls for the Resources document blocks (Policies, Union Docs,
// Crash Charts, ...). `category` is the block's key.
// Backend: internal/crewtak/resources/documents.go.

export const documentsQueryKey = category => ['crewtakDocuments', category]

// Big files on station Wi-Fi need far longer than the usual 10 s timeout.
const UPLOAD_TIMEOUT_MS = 15 * 60 * 1000

const errorFrom = async (resp, fallback) => {
  if (!resp) return fallback
  if (resp.status === 413) return 'That file is over the 50 MB limit'
  try {
    return (await resp.json()).error || fallback
  } catch {
    return fallback
  }
}

export const fetchDocuments = async category => {
  const resp = await apiClient.get(
    `/crewtak/documents?category=${encodeURIComponent(category)}`,
  )
  if (!resp?.ok)
    throw new Error(await errorFrom(resp, 'Could not load documents'))
  const body = await resp.json()
  return {
    block: body.block || null,
    canManage: Boolean(body.canManage),
    documents: sortDocuments(body.res || []),
  }
}

export const upload = async (endpoint, formData) => {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), UPLOAD_TIMEOUT_MS)
  try {
    const resp = await apiClient.upload(endpoint, formData, {
      signal: controller.signal,
    })
    if (!resp?.ok) throw new Error(await errorFrom(resp, 'Upload failed'))
    return resp.json()
  } catch (err) {
    if (err?.name === 'AbortError')
      throw new Error('Upload took too long. Try again on a better connection.')
    throw err
  } finally {
    clearTimeout(timer)
  }
}

export const uploadDocument = ({ category, file, notes, title }) => {
  const fields = normalizeDocument({ notes, title })
  const form = new FormData()
  form.append('category', category)
  form.append('title', fields.title)
  form.append('notes', fields.notes)
  form.append('file', file, file.name)
  return upload('/crewtak/documents', form)
}

export const replaceDocumentFile = ({ file, id }) => {
  const form = new FormData()
  form.append('file', file, file.name)
  return upload(`/crewtak/documents/${id}/versions`, form)
}

export const updateDocument = async ({ id, ...fields }) => {
  const resp = await apiClient.put(
    `/crewtak/documents/${id}`,
    JSON.stringify(normalizeDocument(fields)),
  )
  if (!resp?.ok) throw new Error(await errorFrom(resp, 'Could not save'))
  return resp.json()
}

export const deleteDocument = async id => {
  const resp = await apiClient.delete(`/crewtak/documents/${id}`)
  if (!resp?.ok) throw new Error(await errorFrom(resp, 'Could not delete'))
  return resp.json()
}

export const deleteDocumentVersion = async ({ id, versionId }) => {
  const resp = await apiClient.delete(
    `/crewtak/documents/${id}/versions/${versionId}`,
  )
  if (!resp?.ok) throw new Error(await errorFrom(resp, 'Could not delete'))
  return resp.json()
}

// File links in the list are signed for 12 hours; refetch hourly so a page
// left open never shows a dead link.
export const useDocuments = category =>
  useQuery({
    queryFn: () => fetchDocuments(category),
    queryKey: documentsQueryKey(category),
    refetchInterval: 60 * 60 * 1000,
    // A block you can't open (or that was deleted) won't start working on a
    // retry; show the reason straight away.
    retry: 1,
  })
