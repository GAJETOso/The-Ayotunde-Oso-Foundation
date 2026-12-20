import { Skeleton, SkeletonCard } from '@/components/ui/skeleton'

export function PageSkeleton({ cards = 6 }: { cards?: number }) {
  return (
    <div role="status" aria-busy="true">
      <span className="sr-only">Loading…</span>

      <div className="bg-brand-900 py-24">
        <div className="container-xl space-y-4">
          <Skeleton className="h-4 w-24 bg-white/20" />
          <Skeleton className="h-10 w-2/3 max-w-xl bg-white/20" />
          <Skeleton className="h-5 w-1/2 max-w-md bg-white/20" />
        </div>
      </div>

      <div className="container-xl py-16">
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: cards }).map((_, i) => (
            <SkeletonCard key={i} />
          ))}
        </div>
      </div>
    </div>
  )
}
