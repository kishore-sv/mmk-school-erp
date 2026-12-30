import { cn } from "@/lib/utils"

export type DeliveryBucket = "pending" | "sent" | "delivered" | "failed" | "bounced"

export function deliveryBucketForStatus(status: string): DeliveryBucket {
  const s = status.trim().toLowerCase()
  if (s === "delivered") return "delivered"
  if (s === "sent") return "sent"
  if (s === "bounced" || s === "complained") return "bounced"
  if (s === "failed" || s === "dead") return "failed"
  return "pending"
}

const bucketConfig: Record<
  DeliveryBucket,
  { label: string; dot: string; text: string }
> = {
  pending: {
    label: "Pending",
    dot: "bg-amber-500",
    text: "text-amber-700 dark:text-amber-400",
  },
  sent: {
    label: "Sent",
    dot: "bg-sky-500",
    text: "text-sky-700 dark:text-sky-400",
  },
  delivered: {
    label: "Delivered",
    dot: "bg-green-500",
    text: "text-green-700 dark:text-green-400",
  },
  failed: {
    label: "Failed",
    dot: "bg-red-500",
    text: "text-red-700 dark:text-red-400",
  },
  bounced: {
    label: "Bounced",
    dot: "bg-orange-500",
    text: "text-orange-700 dark:text-orange-400",
  },
}

export function EmailDeliveryStatus({
  status,
  compact,
  className,
}: {
  status: string
  compact?: boolean
  className?: string
}) {
  const bucket = deliveryBucketForStatus(status)
  const config = bucketConfig[bucket]
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 text-xs font-medium capitalize",
        config.text,
        className,
      )}
      title={status.replaceAll("_", " ")}
    >
      <span className={cn("size-1.5 shrink-0 rounded-full", config.dot)} aria-hidden />
      {compact ? null : <span>{config.label}</span>}
    </span>
  )
}