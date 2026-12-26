import { useQuery } from '@tanstack/react-query'

import { apiClient } from '@/utils/ApiClient'

// Incidents, closures and winter road conditions near the airport, from
// WisDOT 511WI by way of the CrewTAK server. Backend: internal/crewtak/roads.
export const useRoadAlerts = () =>
  useQuery({
    queryKey: ['crewtakRoadAlerts'],
    queryFn: async () => {
      const resp = await apiClient.get('/crewtak/roads/alerts')
      if (!resp.ok) throw new Error('No road information')
      return resp.json()
    },
    refetchInterval: 60 * 1000,
    refetchIntervalInBackground: true,
    staleTime: 30 * 1000,
  })
