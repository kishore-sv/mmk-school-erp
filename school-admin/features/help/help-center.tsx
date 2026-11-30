import { ListEmptyState } from "@/components/list-empty-state"

export function HelpCenter() {
  return (
    <div className="rounded-lg border bg-card">
      <ListEmptyState
        size="md"
        title="Help centre coming soon"
        description="Step-by-step guides, documentation, and walkthrough videos for the school admin portal will appear here."
        illustrationSrc="/illustrations/list_empty_dark.svg"
        className="px-6"
      />
    </div>
  )
}