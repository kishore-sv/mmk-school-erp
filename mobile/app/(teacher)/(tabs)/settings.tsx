import { ScrollView, View } from "react-native"
import { useScrollBottomPadding } from "../../../lib/use-scroll-bottom-padding"

import { ScreenHeader } from "../../../components/navigation/screen-header"
import { SettingsHub } from "../../../components/settings/settings-hub"
import { useSettingsLinksWithAnnouncementBadge } from "../../../components/settings/use-settings-links"

const TEACHER_SETTINGS_LINKS = [
  { title: "Profile", href: "/(teacher)/profile", icon: "person-outline" as const },
  { title: "Diary & homework", href: "/(teacher)/diary-homework", icon: "book-outline" as const },
  { title: "School calendar", href: "/(teacher)/calendar", icon: "calendar-outline" as const },
  { title: "Announcements", href: "/(teacher)/announcements", icon: "megaphone-outline" as const },
  { title: "Communication", href: "/(teacher)/communication", icon: "chatbubbles-outline" as const },
  { title: "Notifications", href: "/(teacher)/notifications", icon: "notifications-outline" as const },
  { title: "Marks & progress", href: "/(teacher)/marks", icon: "bar-chart-outline" as const },
  { title: "Transport routes", href: "/(teacher)/transport-routes", icon: "bus-outline" as const },
  { title: "Password", href: "/(teacher)/change-password", icon: "lock-closed-outline" as const },
  { title: "Help", href: "/(teacher)/help", icon: "headset-outline" as const },
]

export default function TeacherSettings() {
  const scrollBottomPadding = useScrollBottomPadding()
  const links = useSettingsLinksWithAnnouncementBadge(TEACHER_SETTINGS_LINKS)
  return (
    <View className="bg-background" style={{ flex: 1 }}>
      <ScreenHeader title="Settings" />
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: scrollBottomPadding }}>
        <SettingsHub links={links} />
      </ScrollView>
    </View>
  )
}