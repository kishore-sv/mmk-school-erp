import { Image } from "expo-image"
import { Text, View } from "react-native"

const ILLUSTRATION = require("../../assets/illustrations/announcements-inbox-empty.svg")

export function AnnouncementsEmptyState({
  title,
  description,
  compact,
}: {
  title: string
  description: string
  compact?: boolean
}) {
  return (
    <View className={`items-center px-6 ${compact ? "py-8" : "flex-1 justify-center py-12"}`}>
      <Image source={ILLUSTRATION} style={{ width: 200, height: 140 }} contentFit="contain" accessibilityIgnoresInvertColors />
      <Text className="mt-4 text-center text-lg font-semibold text-foreground">{title}</Text>
      <Text className="mt-2 text-center text-sm leading-relaxed text-muted-foreground">{description}</Text>
    </View>
  )
}