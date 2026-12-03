import { Text, View } from "react-native"
import { Image } from "react-native"

import { PhotoAvatar } from "../ui/photo-avatar"
import type { PublicSchool } from "../../types/portal"

const ICON_SIZE = 112
const ICON_RADIUS = 10
const CARD_RADIUS = 12

/** First splash: MMK product mark (local asset, no network). */
export function MmkSplashView() {
  return (
    <View
      className="border border-border bg-background p-2"
      style={{
        borderRadius: CARD_RADIUS,
        shadowColor: "#000",
        shadowOpacity: 0.06,
        shadowRadius: 10,
        shadowOffset: { width: 0, height: 3 },
        elevation: 3,
      }}
    >
      <Image
        source={require("../../assets/icon.png")}
        accessibilityLabel="MMK School"
        style={{
          width: ICON_SIZE,
          height: ICON_SIZE,
          borderRadius: ICON_RADIUS,
        }}
        resizeMode="cover"
      />
    </View>
  )
}

/** Second splash: resolved school identity (logo + name). */
export function SchoolSplashView({ school }: { school: PublicSchool }) {
  return (
    <View className="items-center gap-4 px-8" accessibilityRole="summary">
      <PhotoAvatar photoUrl={school.logoUrl} name={school.name} size={104} />
      <View className="items-center gap-1">
        <Text className="text-center text-2xl font-semibold text-foreground" numberOfLines={3}>
          {school.name}
        </Text>
        <Text className="text-center text-sm text-muted-foreground">{school.schoolCode}</Text>
      </View>
    </View>
  )
}