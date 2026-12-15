import { IconInfoCircle } from "@tabler/icons-react"

import { Button } from "@/components/ui/button"

export function BackendRequiredBanner({
  feature,
  onRetry,
}: {
  feature: string
  onRetry?: () => void
}) {
  return (
    <div className="flex flex-col gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 p-4 text-sm text-amber-950 dark:text-amber-100">
      <div className="flex items-center gap-2 font-medium">
        <IconInfoCircle className="size-5 shrink-0" aria-hidden />
        <span>Server APIs not available yet</span>
      </div>
      <p>
        The School Admin workspace for {feature} is ready, but admission APIs and database tables are not deployed in
        this environment. Lists and actions will connect automatically once{" "}
        <span className="font-mono text-xs">/api/v1/school/admission-*</span> endpoints exist. See{" "}
        <span className="font-mono text-xs">docs/admission-management/implementation-status.md</span> for the build
        sequence.
      </p>
      {onRetry ? (
        <div>
          <Button type="button" variant="outline" size="sm" onClick={onRetry}>
            Check again
          </Button>
        </div>
      ) : null}
    </div>
  )
}