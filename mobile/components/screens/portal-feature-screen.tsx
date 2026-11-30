import { ScrollView, Text, View } from "react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"

import { DashboardProfileCard } from "../dashboard/dashboard-profile-card"
import { ScreenHeader } from "../navigation/screen-header"
import { ScreenState } from "../states/screen-state"
import { useAuth } from "../../hooks/use-auth"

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

export function DashboardScreen({ title }: { title: string }) {
  const insets = useSafeAreaInsets()
  const { user } = useAuth()

  return (
    <View className="flex-1 bg-background">
      <ScreenHeader title={title} />
      <ScrollView
        className="flex-1 px-4"
        contentContainerStyle={{ paddingTop: 16, paddingBottom: insets.bottom + 24, gap: 16 }}
      >
        {user ? <DashboardProfileCard user={user} /> : null}
        <Text className="text-base text-muted-foreground">
          This dashboard mirrors the web Portal home. Detailed data will load from the same APIs as each web page ships.
        </Text>
        <ScreenState
          illustration={require("../../assets/illustrations/no-content.png")}
          title="No activity yet"
          description="When modules are connected to backend APIs, summaries and tasks will appear here."
        />
      </ScrollView>
    </View>
  )
}