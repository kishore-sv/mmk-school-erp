import { ScrollView, View } from "react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"

import { ScreenHeader } from "../../../components/navigation/screen-header"
import { SettingsHub } from "../../../components/settings/settings-hub"

export default function TeacherSettings() {
  const insets = useSafeAreaInsets()
  return (
    <View className="flex-1 bg-background">
      <ScreenHeader title="Settings" />
      <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}>
        <SettingsHub
          links={[
            { title: "Profile", href: "/(teacher)/profile", icon: "person-outline" },
            { title: "Announcements", href: "/(teacher)/announcements", icon: "megaphone-outline" },
            { title: "Diary & homework", href: "/(teacher)/diary-homework", icon: "book-outline" },
            { title: "Marks & progress", href: "/(teacher)/marks", icon: "bar-chart-outline" },
            { title: "Communication", href: "/(teacher)/communication", icon: "chatbubbles-outline" },
            { title: "Transport routes", href: "/(teacher)/transport-routes", icon: "bus-outline" },
            { title: "Help", href: "/(teacher)/help", icon: "headset-outline" },
          ]}
        />
      </ScrollView>
    </View>
  )
}