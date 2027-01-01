import { useMemo } from "react"
import { ScrollView, View } from "react-native"
import { useScrollBottomPadding } from "../../../lib/use-scroll-bottom-padding"

import { ScreenHeader } from "../../../components/navigation/screen-header"
import { SettingsHub } from "../../../components/settings/settings-hub"
import { useSettingsLinksWithAnnouncementBadge } from "../../../components/settings/use-settings-links"
import { useSchoolFeatures } from "../../../hooks/use-school-features"

const STUDENT_SETTINGS_LINKS = [
  { title: "Profile", href: "/(student)/profile", icon: "person-outline" as const },
  { title: "Diary & homework", href: "/(student)/diary-homework", icon: "book-outline" as const },
  { title: "School calendar", href: "/(student)/calendar", icon: "calendar-outline" as const },
  { title: "Announcements", href: "/(student)/announcements", icon: "megaphone-outline" as const },
  { title: "Notifications", href: "/(student)/notifications", icon: "notifications-outline" as const },
  { title: "Exams & results", href: "/(student)/(tabs)/exams", icon: "ribbon-outline" as const },
  { title: "Transport routes", href: "/(student)/transport-routes", icon: "bus-outline" as const },
  { title: "Bus tracking", href: "/(student)/transport-tracking", icon: "navigate-outline" as const },
  { title: "Password", href: "/(student)/change-password", icon: "lock-closed-outline" as const },
  { title: "Help", href: "/(student)/help", icon: "headset-outline" as const },
]

export default function StudentSettings() {
  const scrollBottomPadding = useScrollBottomPadding()
  const { isLinkEnabled } = useSchoolFeatures("student")
  const enabledLinks = useMemo(
    () => STUDENT_SETTINGS_LINKS.filter((link) => isLinkEnabled(link.href)),
    [isLinkEnabled],
  )
  const links = useSettingsLinksWithAnnouncementBadge(enabledLinks)
  return (
    <View className="bg-background" style={{ flex: 1 }}>
      <ScreenHeader title="More" />
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: scrollBottomPadding }}>
        <SettingsHub links={links} />
      </ScrollView>
    </View>
  )
}