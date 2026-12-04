import { Image } from "expo-image"
import { Text, View } from "react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"
import { router } from "expo-router"

import { useAuth } from "../../hooks/use-auth"
import { homeRouteForRole } from "../../lib/portal-navigation"
import { PrimaryButton } from "../ui/primary-button"

const ILLUSTRATION = require("../../assets/illustrations/empty_state_generic_404_dark.svg")

type NotFoundScreenProps = {
  title?: string
  description?: string
  actionLabel?: string
}

export function NotFoundScreen({
  title = "Page not found",
  description = "This screen is not part of the portal app.",
  actionLabel = "Back to home",
}: NotFoundScreenProps) {
  const insets = useSafeAreaInsets()
  const { user } = useAuth()

  function goHome() {
    if (user) {
      router.replace(homeRouteForRole(user.role) as never)
      return
    }
    router.replace("/(auth)/login")
  }

  return (
    <View
      className="flex-1 items-center justify-center bg-background px-8"
      style={{ paddingTop: insets.top, paddingBottom: Math.max(insets.bottom, 24) }}
    >
      <Image
        source={ILLUSTRATION}
        style={{ width: 280, height: 180 }}
        contentFit="contain"
        accessibilityIgnoresInvertColors
      />
      <Text className="mt-6 text-center text-2xl font-semibold text-foreground">{title}</Text>
      <Text className="mt-2 text-center text-base leading-relaxed text-muted-foreground">{description}</Text>
      <View className="mt-6 w-full max-w-xs">
        <PrimaryButton label={actionLabel} onPress={goHome} />
      </View>
    </View>
  )
}