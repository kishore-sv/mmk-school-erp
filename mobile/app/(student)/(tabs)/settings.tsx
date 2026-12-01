import { ScrollView, View } from "react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"

import { ScreenHeader } from "../../../components/navigation/screen-header"
import { SettingsHub } from "../../../components/settings/settings-hub"

export default function StudentSettings() {
  const insets = useSafeAreaInsets()
  return (
    <View className="flex-1 bg-background">
      <ScreenHeader title="Settings" />
      <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}>
        <SettingsHub
          links={[
            { title: "Profile", href: "/(student)/profile", icon: "person-outline" },
            { title: "Announcements", href: "/(student)/announcements", icon: "megaphone-outline" },
            { title: "Diary & homework", href: "/(student)/diary-homework", icon: "book-outline" },
            { title: "Calendar", href: "/(student)/calendar", icon: "calendar-outline" },
            { title: "Notifications", href: "/(student)/notifications", icon: "notifications-outline" },
            { title: "Transport routes", href: "/(student)/transport-routes", icon: "bus-outline" },
            { title: "Help", href: "/(student)/help", icon: "headset-outline" },
          ]}
        />
      </ScrollView>
    </View>
  )
}