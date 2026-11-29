import { ScrollView, Text, View } from "react-native"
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

export function DashboardScreen({
  title,
  schoolName,
  subtitle,
}: {
  title: string
  schoolName: string
  subtitle: string
}) {
  const insets = useSafeAreaInsets()
  return (
    <View className="flex-1 bg-background">
      <ScreenHeader title={title} />
      <ScrollView
        className="flex-1 px-4"
        contentContainerStyle={{ paddingTop: 16, paddingBottom: insets.bottom + 24, gap: 16 }}
      >
        <View className="rounded-2xl border border-border bg-background p-4">
          <Text className="text-sm text-muted-foreground">{schoolName}</Text>
          <Text className="mt-1 text-xl font-semibold text-foreground">{subtitle}</Text>
          <Text className="mt-3 text-base text-muted-foreground">
            This dashboard mirrors the web Portal home. Detailed data will load from the same APIs as each web page ships.
          </Text>
        </View>
        <ScreenState
          illustration={require("../../assets/illustrations/no-content.png")}
          title="No activity yet"
          description="When modules are connected to backend APIs, summaries and tasks will appear here."
        />
      </ScrollView>
    </View>
  )
}