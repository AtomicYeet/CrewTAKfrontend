import { useQuery } from '@tanstack/react-query'

import { apiClient } from '@/utils/ApiClient'

// Traffic cameras near the airport, from WisDOT 511WI by way of the CrewTAK
// server (which holds the key). Backend: internal/crewtak/roads.
const fetchCameras = async () => {
  const resp = await apiClient.get('/crewtak/roads/cameras')
  let body = null
  try {
    body = await resp.json()
  } catch {
    // Handled below.
  }
  if (!resp.ok || !body)
    throw new Error(body?.error || 'Could not load the traffic cameras')
  return {
    cameras: body.res || [],
    configured: body.configured !== false,
    radiusMiles: body.radiusMiles,
    stale: Boolean(body.stale),
  }
}

export const useCameras = () =>
  useQuery({
    queryKey: ['crewtakCameras'],
    queryFn: fetchCameras,
    refetchInterval: 30 * 60 * 1000,
    staleTime: 10 * 60 * 1000,
  })
