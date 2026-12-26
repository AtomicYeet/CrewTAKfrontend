import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { apiClient } from '@/utils/ApiClient'

// Server calls for the Fire Extinguishers module.
// Backend: internal/crewtak/extinguishers.

const KEY = 'crewtakExtinguishers'

const read = async (resp, fallback) => {
  if (!resp?.ok) {
    const problem = await resp?.json().catch(() => null)
    throw new Error(problem?.error || fallback)
  }
  return resp.json()
}

// The areas and their checks for a month ('' = this month).
export const useExtinguishers = (month = '') =>
  useQuery({
    queryFn: async () =>
      read(
        await apiClient.get(
          `/crewtak/extinguishers${month ? `?month=${month}` : ''}`,
        ),
        'Could not load fire extinguishers',
      ),
    queryKey: [KEY, month],
    refetchInterval: 60 * 1000,
  })

// Cross an area off, flag an issue on it, or undo it. `month` is the one on
// screen, so a page left open over the 1st can't touch the new month.
export const useExtinguisherChange = options => {
  const queryClient = useQueryClient()
  return useMutation({
    ...options,
    mutationFn: async ({ key, ...change }) =>
      read(
        await apiClient.put(
          `/crewtak/extinguishers/${key}`,
          JSON.stringify(change),
        ),
        'Could not save',
      ),
    onSettled: () => queryClient.invalidateQueries({ queryKey: [KEY] }),
    onSuccess: data => queryClient.setQueryData([KEY, ''], data),
  })
}
