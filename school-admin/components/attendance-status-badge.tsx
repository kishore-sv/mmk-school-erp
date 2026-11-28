import { Badge } from "@/components/ui/badge"
import {
  attendanceStatusClassNames,
  normalizeAttendanceRecordStatus,
} from "@/lib/attendance-status-styles"
import { cn } from "cn"

function formatStatusLabel(value: string) {
  return value.replaceAll("_", " ")
}

export function AttendanceStatusBadge({ value, className }: { value: string; className?: string }) {
  const status = normalizeAttendanceRecordStatus(value)
  if (status) {
    return (
      <Badge variant="outline" className={cn(attendanceStatusClassNames[status], className)}>
        {formatStatusLabel(value)}
      </Badge>
    )
  }
  return (
    <Badge variant="secondary" className={className}>
      {formatStatusLabel(value)}
    </Badge>
  )
}