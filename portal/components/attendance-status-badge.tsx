import { Badge } from "@/components/ui/badge"
import {
  attendanceStatusClassNames,
  attendanceStatusLabels,
  normalizeAttendanceRecordStatus,
} from "@/lib/attendance-status-styles"
import { cn } from "cn"

export function AttendanceStatusBadge({ value, className }: { value: string; className?: string }) {
  const status = normalizeAttendanceRecordStatus(value)
  if (status) {
    return (
      <Badge variant="outline" className={cn(attendanceStatusClassNames[status], className)}>
        {attendanceStatusLabels[status]}
      </Badge>
    )
  }
  return (
    <Badge variant="secondary" className={className}>
      {value.replaceAll("_", " ")}
    </Badge>
  )
}