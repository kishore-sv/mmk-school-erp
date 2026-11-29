import { ScrollView, View } from "react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"

import { ChildSwitcher } from "../../../components/parent/child-switcher"
import { ScreenHeader } from "../../../components/navigation/screen-header"
import { SettingsHub } from "../../../components/settings/settings-hub"

export default function ParentSettings() {
  const insets = useSafeAreaInsets()
  return (
    <View className="flex-1 bg-background">
      <ScreenHeader title="Settings" />
      <ChildSwitcher />
      <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}>
        <SettingsHub
          links={[
            { title: "Child profile", href: "/(parent)/profile" },
            { title: "Diary & homework", href: "/(parent)/diary-homework" },
            { title: "Exams & results", href: "/(parent)/exams" },
            { title: "Leave", href: "/(parent)/leave" },
            { title: "Communication", href: "/(parent)/communication" },
            { title: "Notifications", href: "/(parent)/notifications" },
          ]}
        />
      </ScrollView>
    </View>
  )
}