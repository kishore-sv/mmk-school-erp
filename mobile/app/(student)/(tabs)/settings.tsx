import { ScrollView, View } from "react-native"
import { useScrollBottomPadding } from "../../../lib/use-scroll-bottom-padding"

import { ScreenHeader } from "../../../components/navigation/screen-header"
import { SettingsHub } from "../../../components/settings/settings-hub"
import { useSettingsLinksWithAnnouncementBadge } from "../../../components/settings/use-settings-links"

const STUDENT_SETTINGS_LINKS = [
  { title: "Profile", href: "/(student)/profile", icon: "person-outline" as const },
  { title: "Diary & homework", href: "/(student)/diary-homework", icon: "book-outline" as const },
  { title: "School calendar", href: "/(student)/calendar", icon: "calendar-outline" as const },
  { title: "Announcements", href: "/(student)/announcements", icon: "megaphone-outline" as const },
  { title: "Notifications", href: "/(student)/notifications", icon: "notifications-outline" as const },
  { title: "Exams & results", href: "/(student)/(tabs)/exams", icon: "ribbon-outline" as const },
  { title: "Transport routes", href: "/(student)/transport-routes", icon: "bus-outline" as const },
  { title: "Password", href: "/(student)/change-password", icon: "lock-closed-outline" as const },
  { title: "Help", href: "/(student)/help", icon: "headset-outline" as const },
]

export default function StudentSettings() {
  const scrollBottomPadding = useScrollBottomPadding()
  const links = useSettingsLinksWithAnnouncementBadge(STUDENT_SETTINGS_LINKS)
  return (
    <View className="bg-background" style={{ flex: 1 }}>
      <ScreenHeader title="Settings" />
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: scrollBottomPadding }}>
        <SettingsHub links={links} />
      </ScrollView>
    </View>
  )
}