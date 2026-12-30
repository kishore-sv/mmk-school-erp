import { Badge } from "@/components/ui/badge"
import { cn } from "cn"

import type { SupportTicketStatus } from "@/lib/support-tickets/api"

const styles: Record<SupportTicketStatus, string> = {
  open: "border-blue-500 bg-blue-500/10 text-blue-800",
  in_progress: "border-amber-500 bg-amber-500/10 text-amber-900",
  waiting_for_school: "border-purple-500 bg-purple-500/10 text-purple-900",
  resolved: "border-green-500 bg-green-500/10 text-green-800",
  closed: "border-neutral-500 bg-neutral-500/10 text-neutral-700",
}

const labels: Record<SupportTicketStatus, string> = {
  open: "Open",
  in_progress: "In progress",
  waiting_for_school: "Waiting for school",
  resolved: "Resolved",
  closed: "Closed",
}

export function TicketStatusBadge({ status }: { status: SupportTicketStatus }) {
  return (
    <Badge variant="outline" className={cn(styles[status])}>
      {labels[status]}
    </Badge>
  )
}