import { Text, View } from "react-native"
import { Image } from "expo-image"
import { Ionicons } from "@expo/vector-icons"

import { resolveAssetUrl } from "@/utils/resolve-asset-url"

const LOGO_SIZE = 56
const LOGO_RADIUS = 12

export function DashboardSchoolCard({
  schoolName,
  schoolLogoUrl,
  schoolCode,
}: {
  schoolName: string
  schoolLogoUrl: string | null | undefined
  schoolCode?: string | null
}) {
  const uri = resolveAssetUrl(schoolLogoUrl ?? null)

  return (
    <View className="flex-row items-center gap-3 rounded-2xl border border-border bg-card p-4">
      {uri ? (
        <Image
          source={{ uri }}
          style={{ width: LOGO_SIZE, height: LOGO_SIZE, borderRadius: LOGO_RADIUS }}
          contentFit="cover"
          accessibilityLabel={`${schoolName} logo`}
        />
      ) : (
        <View
          style={{ width: LOGO_SIZE, height: LOGO_SIZE, borderRadius: LOGO_RADIUS }}
          className="items-center justify-center bg-muted"
          accessibilityLabel="School logo placeholder"
        >
          <Ionicons name="school-outline" size={28} color="#737373" />
        </View>
      )}
      <View className="min-w-0 flex-1 gap-0.5">
        <Text className="text-base font-semibold leading-snug text-foreground" numberOfLines={3}>
          {schoolName}
        </Text>
        {schoolCode ? <Text className="text-sm text-muted-foreground">School code · {schoolCode}</Text> : null}
      </View>
    </View>
  )
}