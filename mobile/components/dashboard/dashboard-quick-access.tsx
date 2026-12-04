import { Pressable, Text, View } from "react-native"
import { router } from "expo-router"
import { Ionicons } from "@expo/vector-icons"

import type { PortalRole } from "../../types/portal"
import { PRIMARY_COLOR } from "../../lib/theme-colors"

type QuickAccessItem = {
  title: string
  href: string
  icon: keyof typeof Ionicons.glyphMap
}

const QUICK_ACCESS: Record<PortalRole, QuickAccessItem[]> = {
  teacher: [
    { title: "School calendar", href: "/(teacher)/calendar", icon: "calendar-outline" },
    { title: "My timetable", href: "/(teacher)/(tabs)/timetable", icon: "grid-outline" },
    { title: "Announcements", href: "/(teacher)/announcements", icon: "megaphone-outline" },
    { title: "My profile", href: "/(teacher)/profile", icon: "person-outline" },
  ],
  student: [
    { title: "School calendar", href: "/(student)/calendar", icon: "calendar-outline" },
    { title: "Timetable", href: "/(student)/(tabs)/timetable", icon: "grid-outline" },
    { title: "Announcements", href: "/(student)/announcements", icon: "megaphone-outline" },
    { title: "Profile", href: "/(student)/profile", icon: "person-outline" },
  ],
  parent: [
    { title: "School calendar", href: "/(parent)/calendar", icon: "calendar-outline" },
    { title: "Timetable", href: "/(parent)/(tabs)/timetable", icon: "grid-outline" },
    { title: "Announcements", href: "/(parent)/announcements", icon: "megaphone-outline" },
    { title: "Child profile", href: "/(parent)/profile", icon: "people-outline" },
  ],
}

const COLS = 4

function QuickAccessTile({ item }: { item: QuickAccessItem }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={item.title}
      onPress={() => router.push(item.href as never)}
      className="items-center gap-2 active:opacity-70"
      style={{ width: `${100 / COLS}%` }}
    >
      <View className="h-14 w-14 items-center justify-center rounded-2xl border border-border bg-background">
        <Ionicons name={item.icon} size={26} color={PRIMARY_COLOR} />
      </View>
      <Text className="px-0.5 text-center text-xs font-medium leading-tight text-foreground" numberOfLines={2}>
        {item.title}
      </Text>
    </Pressable>
  )
}

export function DashboardQuickAccess({ role }: { role: PortalRole }) {
  const items = QUICK_ACCESS[role]

  return (
    <View className="gap-3">
      <Text className="text-sm font-medium text-foreground">Quick access</Text>
      <View className="rounded-2xl border border-border bg-card p-4">
        <View className="flex-row flex-wrap gap-y-4">
          {items.map((item) => (
            <QuickAccessTile key={item.href} item={item} />
          ))}
        </View>
      </View>
    </View>
  )
}