import { Text, View } from "react-native"
import { Image } from "expo-image"
import { Ionicons } from "@expo/vector-icons"

import { resolveAssetUrl } from "../../utils/resolve-asset-url"

type PhotoAvatarProps = {
  photoUrl: string | null | undefined
  name: string
  size?: number
}

export function PhotoAvatar({ photoUrl, name, size = 48 }: PhotoAvatarProps) {
  const uri = resolveAssetUrl(photoUrl ?? null)
  const dimension = { width: size, height: size, borderRadius: size / 2 }

  if (uri) {
    return (
      <Image
        source={{ uri }}
        style={dimension}
        contentFit="cover"
        accessibilityLabel={`${name} photo`}
      />
    )
  }

  const initials = name
    .split(/\s+/)
    .map((part) => part.charAt(0))
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase()

  return (
    <View style={dimension} className="items-center justify-center bg-muted">
      {initials ? (
        <Text className="font-semibold text-muted-foreground" style={{ fontSize: size * 0.32 }}>
          {initials}
        </Text>
      ) : (
        <Ionicons name="person-outline" size={Math.round(size * 0.45)} color="#737373" />
      )}
    </View>
  )
}