import { ScrollView, View } from "react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"

import { ScreenHeader } from "../navigation/screen-header"
import { ScreenState } from "../states/screen-state"

type PortalFeatureScreenProps = {
  title: string
  description: string
  showBack?: boolean
}

export function PortalFeatureScreen({ title, description, showBack }: PortalFeatureScreenProps) {
  const insets = useSafeAreaInsets()
  return (
    <View className="flex-1 bg-background">
      <ScreenHeader title={title} showBack={showBack} />
      <ScrollView
        className="flex-1"
        contentContainerStyle={{ flexGrow: 1, paddingBottom: insets.bottom + 16 }}
        showsVerticalScrollIndicator={false}
      >
        <ScreenState title={title} description={description} illustration={require("../../assets/illustrations/no-content.png")} />
      </ScrollView>
    </View>
  )
}
