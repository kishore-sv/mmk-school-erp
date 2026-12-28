import { Image } from "expo-image"
import { Text, View } from "react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"

import { PrimaryButton } from "../ui/primary-button"

const ILLUSTRATION = require("../../assets/illustrations/error_illustration_v2_darkmode.svg")

type NoInternetScreenProps = {
  message: string
  onRetry?: () => void
}

export function NoInternetScreen({ message, onRetry }: NoInternetScreenProps) {
  const insets = useSafeAreaInsets()

  return (
    <View
      className="flex-1 items-center justify-center bg-background px-8"
      style={{ paddingTop: insets.top, paddingBottom: Math.max(insets.bottom, 24) }}
    >
      <Image
        source={ILLUSTRATION}
        style={{ width: 220, height: 220 }}
        contentFit="contain"
        accessibilityIgnoresInvertColors
      />
      <Text className="mt-6 text-center text-base leading-relaxed text-foreground">{message}</Text>
      {onRetry ? (
        <View className="mt-8 w-full max-w-xs">
          <PrimaryButton label="Try again" onPress={onRetry} />
        </View>
      ) : null}
    </View>
  )
}