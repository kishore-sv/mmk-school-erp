import { Text, View } from "react-native"

import { attendanceStatusColors, attendanceStatusLabels } from "../../lib/attendance-status-styles"
import type { AttendanceRecordStatus } from "../../types/attendance"

export function AttendanceStatusBadge({
  value,
  compact,
}: {
  value: AttendanceRecordStatus
  compact?: boolean
}) {
  const color = attendanceStatusColors[value]
  const label = attendanceStatusLabels[value]

  return (
    <View
      className={`self-start rounded-full border px-2 ${compact ? "py-0.5" : "py-1"}`}
      style={{ borderColor: color, backgroundColor: `${color}22` }}
    >
      <Text className={`font-medium text-foreground ${compact ? "text-[10px]" : "text-xs"}`} style={{ color }}>
        {label}
      </Text>
    </View>
  )
}