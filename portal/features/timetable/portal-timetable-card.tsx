"use client"

import { Badge } from "@/components/ui/badge"
import { cn } from "cn"
import type { PortalTimetableCard } from "@/features/portal-types"

const SUSPEND_LABELS: Record<string, string> = {
  teacher_unavailable: "Teacher unavailable",
  classroom_unavailable: "Classroom unavailable",
  school_event: "School event",
  examination: "Examination",
  administrative: "Administrative",
  other: "Other",
}

export function PortalTimetableCardView({
  card,
  role,
  className,
}: {
  card: PortalTimetableCard
  role: "teacher" | "student" | "parent"
  className?: string
}) {
  const roomLine = card.roomName ? `Classroom: ${card.roomName}` : null

  return (
    <div
      className={cn(
        "flex w-full min-w-0 flex-col gap-0.5 overflow-hidden rounded-md border p-2 text-left text-xs leading-snug break-words",
        card.suspended
          ? "border-border bg-muted text-muted-foreground"
          : "border-primary/20 bg-primary/10 text-foreground",
        className,
      )}
    >
      <span className="font-medium">{card.subjectName}</span>
      {role === "teacher" ? <span>{card.classLabel}</span> : null}
      {role === "student" || role === "parent" ? <span>{card.teacherName}</span> : null}
      {role === "parent" ? <span>{card.classLabel}</span> : null}
      <span>
        {card.startTime} - {card.endTime}
      </span>
      {roomLine ? <span className="text-[11px] opacity-80">{roomLine}</span> : null}
      {card.suspended ? (
        <Badge variant="secondary" className="mt-1 w-fit">
          Suspended
        </Badge>
      ) : null}
      {card.suspended && card.suspensionReason ? (
        <span className="text-[11px]">{SUSPEND_LABELS[card.suspensionReason] ?? card.suspensionReason}</span>
      ) : null}
    </div>
  )
}