import { Text, View } from "react-native"

import { formatWorkflowStatus } from "../../lib/marks-display"

type Tone = "neutral" | "success" | "warning" | "primary"

function toneForStatus(value: string): Tone {
  const normalized = value.trim().toLowerCase().replace(/[\s-]+/g, "_")
  if (normalized === "draft" || normalized === "in_progress") return "neutral"
  if (normalized === "submitted" || normalized === "under_review") return "primary"
  if (normalized === "approved") return "success"
  if (normalized === "returned") return "warning"
  return "neutral"
}

const TONE_CLASS: Record<Tone, { box: string; text: string }> = {
  neutral: { box: "bg-muted", text: "text-foreground" },
  primary: { box: "border border-primary/30 bg-primary/10", text: "text-primary" },
  success: { box: "bg-green-500/10", text: "text-green-700" },
  warning: { box: "bg-amber-500/15", text: "text-amber-800" },
}

export function MarksWorkflowBadge({ value, compact }: { value: string; compact?: boolean }) {
  const tone = toneForStatus(value)
  const styles = TONE_CLASS[tone]
  return (
    <View className={`rounded-md ${compact ? "px-1.5 py-0.5" : "px-2 py-0.5"} ${styles.box}`}>
      <Text className={`${compact ? "text-[10px]" : "text-xs"} font-medium capitalize ${styles.text}`}>
        {formatWorkflowStatus(value)}
      </Text>
    </View>
  )
}