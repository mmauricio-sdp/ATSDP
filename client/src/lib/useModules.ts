import { useQuery } from '@tanstack/react-query'
import { api } from './api'
import type { ModuleInfo } from './types'

export function useModules() {
  return useQuery({
    queryKey: ['modules'],
    queryFn: () => api.get<ModuleInfo[]>('/modules'),
  })
}
