import { Image, ScrollView, Text, View } from "react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"

import { PORTAL_HELP_EMPTY, PORTAL_HELP_INTRO } from "../../lib/portal-help-copy"
import type { PortalRole } from "../../types/portal"
import { ScreenHeader } from "../navigation/screen-header"

const HELP_ILLUSTRATION = require("../../assets/illustrations/no-content.png")

export function HelpScreen({ role }: { role: PortalRole }) {
  const insets = useSafeAreaInsets()
  const intro = PORTAL_HELP_INTRO[role]
  const empty = PORTAL_HELP_EMPTY[role]

  return (
    <View className="flex-1 bg-background">
      <ScreenHeader title="Help" showBack />
      <ScrollView
        className="flex-1"
        contentContainerStyle={{ paddingBottom: insets.bottom + 24, flexGrow: 1 }}
        showsVerticalScrollIndicator={false}
      >
        <Text className="px-4 pt-3 text-sm text-muted-foreground">{intro}</Text>
        <View className="mx-4 mt-4 rounded-2xl border border-border bg-background">
          <View className="items-center gap-3 px-6 py-12">
            <Image
              source={HELP_ILLUSTRATION}
              accessibilityIgnoresInvertColors
              className="h-36 w-48"
              resizeMode="contain"
            />
            <Text className="text-center text-lg font-semibold text-foreground">{empty.title}</Text>
            <Text className="text-center text-sm leading-5 text-muted-foreground">{empty.description}</Text>
          </View>
        </View>
      </ScrollView>
    </View>
  )
}