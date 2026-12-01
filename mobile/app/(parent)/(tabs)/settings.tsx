import { ScrollView, View } from "react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"

import { ScreenHeader } from "../../../components/navigation/screen-header"
import { SettingsHub } from "../../../components/settings/settings-hub"

export default function ParentSettings() {
  const insets = useSafeAreaInsets()
  return (
    <View className="flex-1 bg-background">
      <ScreenHeader title="Settings" />
      <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}>
        <SettingsHub
          links={[
            { title: "Child profile", href: "/(parent)/profile", icon: "people-outline" },
            { title: "Announcements", href: "/(parent)/announcements", icon: "megaphone-outline" },
            { title: "Diary & homework", href: "/(parent)/diary-homework", icon: "book-outline" },
            { title: "Exams & results", href: "/(parent)/exams", icon: "ribbon-outline" },
            { title: "Leave", href: "/(parent)/leave", icon: "airplane-outline" },
            { title: "Communication", href: "/(parent)/communication", icon: "chatbubbles-outline" },
            { title: "Notifications", href: "/(parent)/notifications", icon: "notifications-outline" },
            { title: "Transport routes", href: "/(parent)/transport-routes", icon: "bus-outline" },
            { title: "Help", href: "/(parent)/help", icon: "headset-outline" },
          ]}
        />
      </ScrollView>
    </View>
  )
}