import { Text, View } from "react-native"
import { Ionicons } from "@expo/vector-icons"

import { PRIMARY_COLOR } from "@/lib/theme-colors"

function StatCard({
  icon,
  label,
  value,
}: {
  icon: keyof typeof Ionicons.glyphMap
  label: string
  value: number
}) {
  return (
    <View className="flex-1 gap-2 rounded-2xl border border-border bg-card p-4">
      <View className="h-10 w-10 items-center justify-center rounded-full bg-primary/10">
        <Ionicons name={icon} size={20} color={PRIMARY_COLOR} />
      </View>
      <Text className="text-2xl font-semibold text-foreground">{value}</Text>
      <Text className="text-sm text-muted-foreground">{label}</Text>
    </View>
  )
}

export function DriverSummaryStats({ studentCount, stopCount }: { studentCount: number; stopCount: number }) {
  return (
    <View className="flex-row gap-3">
      <StatCard icon="people-outline" label="Assigned students" value={studentCount} />
      <StatCard icon="location-outline" label="Route stops" value={stopCount} />
    </View>
  )
}