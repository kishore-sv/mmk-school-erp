"use client"

import { AttendanceStatusBadge } from "@/components/attendance-status-badge"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import type { AttendanceRecordStatus } from "@/features/attendance/attendance-types"
import { attendanceStatusLabels } from "@/lib/attendance-status-styles"

const STATUS_OPTIONS: AttendanceRecordStatus[] = [
  "present",
  "absent",
  "late",
  "half_day",
  "leave",
  "excused",
]

type Row = {
  id: string
  primaryLabel: string
  secondaryLabel: string
  status: AttendanceRecordStatus
}

type PortalAttendanceRegisterTableProps = {
  rows: Row[]
  disabled?: boolean
  onStatusChange: (id: string, status: AttendanceRecordStatus) => void
}

export function PortalAttendanceRegisterTable({
  rows,
  disabled,
  onStatusChange,
}: PortalAttendanceRegisterTableProps) {
  if (rows.length === 0) {
    return <p className="text-muted-foreground text-sm">No students are on this register yet.</p>
  }

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Name</TableHead>
          <TableHead className="w-[180px]">Mark</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((row) => (
          <TableRow key={row.id}>
            <TableCell>
              <div className="font-medium">{row.primaryLabel}</div>
              <div className="text-muted-foreground text-xs">{row.secondaryLabel}</div>
            </TableCell>
            <TableCell>
              <select
                className="h-9 w-full min-w-[10rem] rounded-lg border bg-background px-2 text-sm disabled:opacity-50"
                value={row.status}
                disabled={disabled}
                onChange={(event) => onStatusChange(row.id, event.target.value as AttendanceRecordStatus)}
              >
                {STATUS_OPTIONS.map((status) => (
                  <option key={status} value={status}>
                    {attendanceStatusLabels[status]}
                  </option>
                ))}
              </select>
              <div className="mt-1">
                <AttendanceStatusBadge value={row.status} />
              </div>
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}