import { Skeleton } from "@/components/ui/skeleton"

export function SessionLoadingShell() {
  return (
    <div className="flex flex-col gap-6" aria-busy="true" aria-live="polite" aria-label="Loading page">
      <div className="space-y-2">
        <Skeleton className="h-8 w-56" />
        <Skeleton className="h-4 w-full max-w-md" />
      </div>
      <Skeleton className="h-24 w-full max-w-5xl" />
      <Skeleton className="h-64 w-full max-w-5xl" />
    </div>
  )
}
