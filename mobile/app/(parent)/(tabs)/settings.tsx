import { ScrollView, View } from "react-native"
import { useScrollBottomPadding } from "../../../lib/use-scroll-bottom-padding"

import { ScreenHeader } from "../../../components/navigation/screen-header"
import { SettingsHub } from "../../../components/settings/settings-hub"
import { useSettingsLinksWithAnnouncementBadge } from "../../../components/settings/use-settings-links"

const PARENT_SETTINGS_LINKS = [
  { title: "Child profile", href: "/(parent)/profile", icon: "people-outline" as const },
  { title: "Diary & homework", href: "/(parent)/diary-homework", icon: "book-outline" as const },
  { title: "School calendar", href: "/(parent)/calendar", icon: "calendar-outline" as const },
  { title: "Announcements", href: "/(parent)/announcements", icon: "megaphone-outline" as const },
  { title: "Communication", href: "/(parent)/communication", icon: "chatbubbles-outline" as const },
  { title: "Notifications", href: "/(parent)/notifications", icon: "notifications-outline" as const },
  { title: "Exams & results", href: "/(parent)/exams", icon: "ribbon-outline" as const },
  { title: "Transport routes", href: "/(parent)/transport-routes", icon: "bus-outline" as const },
  { title: "Leave", href: "/(parent)/leave", icon: "airplane-outline" as const },
  { title: "Password", href: "/(parent)/change-password", icon: "lock-closed-outline" as const },
  { title: "Help", href: "/(parent)/help", icon: "headset-outline" as const },
]

export default function ParentSettings() {
  const scrollBottomPadding = useScrollBottomPadding()
  const links = useSettingsLinksWithAnnouncementBadge(PARENT_SETTINGS_LINKS)
  return (
    <View className="bg-background" style={{ flex: 1 }}>
      <ScreenHeader title="Settings" />
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: scrollBottomPadding }}>
        <SettingsHub links={links} />
      </ScrollView>
    </View>
  )
}