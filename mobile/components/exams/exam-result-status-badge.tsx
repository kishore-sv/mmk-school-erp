import { Text, View } from "react-native"

import { examResultStatusColors, formatExamResultStatus } from "../../lib/exam-results-display"

export function ExamResultStatusBadge({ value, compact }: { value: string; compact?: boolean }) {
  const colors = examResultStatusColors(value)
  return (
    <View
      className={`self-start rounded-full border px-2 ${compact ? "py-0.5" : "py-1"}`}
      style={{ borderColor: colors.border, backgroundColor: colors.background }}
    >
      <Text
        className={`font-medium capitalize ${compact ? "text-[10px]" : "text-xs"}`}
        style={{ color: colors.text }}
      >
        {formatExamResultStatus(value)}
      </Text>
    </View>
  )
}