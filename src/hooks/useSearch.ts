'use client'

import { useQuery } from '@tanstack/react-query'
import { useDebounce } from '@/hooks/useDebounce'

export const MIN_SEARCH_LENGTH = 2

export type SearchApiResult = {
  id: string
  title: string
  excerpt: string
  href: string
  category: string
  icon: string
}

type SearchResponse = {
  results: SearchApiResult[]
  total: number
  page: number
  limit: number
  hasMore: boolean
}

// Debounced search with request de-duplication, caching and cancellation of
// stale in-flight requests (all handled by React Query).
export function useSearch(query: string, delay = 300) {
  const trimmed = query.trim()
  const debouncedQuery = useDebounce(trimmed, delay)
  const enabled = debouncedQuery.length >= MIN_SEARCH_LENGTH

  const { data, isError, isFetching } = useQuery({
    queryKey: ['search', debouncedQuery.toLowerCase()],
    enabled,
    staleTime: 5 * 60 * 1000,
    queryFn: async ({ signal }) => {
      const res = await fetch(`/api/search?q=${encodeURIComponent(debouncedQuery)}`, { signal })
      if (!res.ok) throw new Error(`Search failed (${res.status})`)
      return (await res.json()) as SearchResponse
    },
  })

  const isPending =
    trimmed.length >= MIN_SEARCH_LENGTH && (debouncedQuery !== trimmed || isFetching)

  return {
    debouncedQuery,
    results: enabled ? data?.results : undefined,
    isError: enabled && isError,
    isPending,
  }
}
