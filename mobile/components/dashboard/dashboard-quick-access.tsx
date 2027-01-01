import { useMemo } from "react"
import { Platform, Pressable, Text, View } from "react-native"
import { router } from "expo-router"
import { Ionicons } from "@expo/vector-icons"
import FontAwesome from "@expo/vector-icons/FontAwesome"

import { useSchoolFeatures } from "../../hooks/use-school-features"
import type { PortalRole } from "../../types/portal"

type QuickAccessItem = {
  title: string
  href: string
  iconColor: string
  tileBackground: string
} & (
  | { iconSet: "ionicons"; icon: keyof typeof Ionicons.glyphMap }
  | { iconSet: "fontawesome"; icon: keyof typeof FontAwesome.glyphMap }
)

const TILE_PALETTE = {
  calendar: { iconColor: "#2563EB", tileBackground: "#EFF6FF" },
  timetable: { iconColor: "#7C3AED", tileBackground: "#F5F3FF" },
  announcements: { iconColor: "#EA580C", tileBackground: "#FFF7ED" },
  profile: { iconColor: "#059669", tileBackground: "#ECFDF5" },
  diary: { iconColor: "#10B981", tileBackground: "#DCFCE7" },
  homework: { iconColor: "#0D9488", tileBackground: "#CCFBF1" },
  communication: { iconColor: "#0891B2", tileBackground: "#ECFEFF" },
  exams: { iconColor: "#DB2777", tileBackground: "#FEE2E2" },
  transport: { iconColor: "#ca8a04", tileBackground: "#fef9c3" },
} as const

const QUICK_ACCESS: Record<PortalRole, QuickAccessItem[]> = {
  teacher: [
    {
      title: "School calendar",
      href: "/(teacher)/calendar",
      iconSet: "ionicons",
      icon: "calendar-outline",
      ...TILE_PALETTE.calendar,
    },
    {
      title: "My timetable",
      href: "/(teacher)/(tabs)/timetable",
      iconSet: "fontawesome",
      icon: "calendar",
      ...TILE_PALETTE.timetable,
    },
    {
      title: "Announcement",
      href: "/(teacher)/announcements",
      iconSet: "ionicons",
      icon: "megaphone-outline",
      ...TILE_PALETTE.announcements,
    },
    {
      title: "Profile",
      href: "/(teacher)/profile",
      iconSet: "ionicons",
      icon: "person-outline",
      ...TILE_PALETTE.profile,
    },
    {
      title: "Homework",
      href: "/(teacher)/diary-homework",
      iconSet: "ionicons",
      icon: "book-outline",
      ...TILE_PALETTE.homework,
    },
    {
      title: "Communication",
      href: "/(teacher)/communication",
      iconSet: "ionicons",
      icon: "chatbubbles-outline",
      ...TILE_PALETTE.communication,
    },
    {
      title:"Transport routes",
      href: "/(teacher)/transport-routes",
      iconSet: "ionicons",
      icon: "bus-outline",
      ...TILE_PALETTE.transport,
    }
  ],
  student: [
    {
      title: "School calendar",
      href: "/(student)/calendar",
      iconSet: "ionicons",
      icon: "calendar-outline",
      ...TILE_PALETTE.calendar,
    },
    {
      title: "Timetable",
      href: "/(student)/(tabs)/timetable",
      iconSet: "fontawesome",
      icon: "calendar",
      ...TILE_PALETTE.timetable,
    },
    {
      title: "Announcement",
      href: "/(student)/announcements",
      iconSet: "ionicons",
      icon: "megaphone-outline",
      ...TILE_PALETTE.announcements,
    },
    {
      title: "Profile",
      href: "/(student)/profile",
      iconSet: "ionicons",
      icon: "person-outline",
      ...TILE_PALETTE.profile,
    },
    {
      title: "Diary & homework",
      href: "/(student)/diary-homework",
      iconSet: "ionicons",
      icon: "book-outline",
      ...TILE_PALETTE.diary,
    },
    {
      title: "Bus tracking",
      href: "/(student)/transport-tracking",
      iconSet: "ionicons",
      icon: "navigate-outline",
      ...TILE_PALETTE.transport,
    },
  ],
  parent: [
    {
      title: "School calendar",
      href: "/(parent)/calendar",
      iconSet: "ionicons",
      icon: "calendar-outline",
      ...TILE_PALETTE.calendar,
    },
    {
      title: "Timetable",
      href: "/(parent)/(tabs)/timetable",
      iconSet: "fontawesome",
      icon: "calendar",
      ...TILE_PALETTE.timetable,
    },
    {
      title: "Announcement",
      href: "/(parent)/announcements",
      iconSet: "ionicons",
      icon: "megaphone-outline",
      ...TILE_PALETTE.announcements,
    },
    {
      title: "Child profile",
      href: "/(parent)/profile",
      iconSet: "ionicons",
      icon: "people-outline",
      ...TILE_PALETTE.profile,
    },
    {
      title: "Diary & homework",
      href: "/(parent)/diary-homework",
      iconSet: "ionicons",
      icon: "book-outline",
      ...TILE_PALETTE.diary,
    },
    {
      title: "Communication",
      href: "/(parent)/communication",
      iconSet: "ionicons",
      icon: "chatbubbles-outline",
      ...TILE_PALETTE.communication,
    },
    {
      title:"Exams & Results",
      href: "/(parent)/exams",
      iconSet: "ionicons",
      icon: "document-text-outline",
      ...TILE_PALETTE.exams,
    },
    {
      title: "Bus tracking",
      href: "/(parent)/transport-tracking",
      iconSet: "ionicons",
      icon: "navigate-outline",
      ...TILE_PALETTE.transport,
    },
  ],
}

const COLS = 4

/** Avoid mid-word wraps (orphan letters) in narrow columns. */
function formatQuickAccessLabel(title: string): string {
  if (title.includes("\n")) return title
  if (title.includes(" & ")) {
    return title.replace(" & ", "\n& ")
  }
  const space = title.indexOf(" ")
  if (space > 0) {
    return `${title.slice(0, space)}\n${title.slice(space + 1)}`
  }
  const compact: Record<string, string> = {
    Announcement: "Announcement",
    Communication: "Chats",
  }
  return compact[title] ?? title
}

function QuickAccessTile({ item }: { item: QuickAccessItem }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={item.title}
      onPress={() => router.push(item.href as never)}
      className="items-center gap-2 active:opacity-70"
      style={{ width: `${100 / COLS}%`, maxWidth: `${100 / COLS}%`, paddingHorizontal: 2 }}
    >
      <View
        className="h-14 w-14 items-center justify-center rounded-2xl"
        style={{ backgroundColor: item.tileBackground }}
      >
        {item.iconSet === "fontawesome" ? (
          <FontAwesome name={item.icon} size={24} color={item.iconColor} />
        ) : (
          <Ionicons name={item.icon} size={26} color={item.iconColor} />
        )}
      </View>
      <View className="min-h-8 w-full items-center justify-center px-0.5">
        <Text
          className="w-full text-center text-[10px] font-medium text-foreground"
          style={{
            lineHeight: 13,
            ...(Platform.OS === "android" ? { textBreakStrategy: "balanced" as const } : null),
          }}
          numberOfLines={2}
        >
          {formatQuickAccessLabel(item.title)}
        </Text>
      </View>
    </Pressable>
  )
}

export function DashboardQuickAccess({ role }: { role: PortalRole }) {
  const { isLinkEnabled } = useSchoolFeatures(role)
  const items = useMemo(
    () => QUICK_ACCESS[role].filter((item) => isLinkEnabled(item.href)),
    [isLinkEnabled, role],
  )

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