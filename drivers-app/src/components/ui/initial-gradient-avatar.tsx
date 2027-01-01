import { useEffect, useState } from "react"
import { Text } from "react-native"
import { Image } from "expo-image"
import { LinearGradient } from "expo-linear-gradient"

import { personFirstInitial } from "@/lib/person-first-initial"
import { parentAvatarGradientColors } from "@/utils/parent-avatar-gradient"
import { resolveAssetUrl } from "@/utils/resolve-asset-url"

type InitialGradientAvatarProps = {
  photoUrl: string | null | undefined
  displayName: string
  avatarSeed?: string | null
  size?: number
  initialFallback?: string
}

function GradientInitial({
  displayName,
  avatarSeed,
  size,
  initialFallback,
}: {
  displayName: string
  avatarSeed?: string | null
  size: number
  initialFallback: string
}) {
  const seed = (avatarSeed ?? displayName).trim() || displayName
  const [from, to] = parentAvatarGradientColors(seed)
  const initial = personFirstInitial(displayName, initialFallback)
  const radius = size / 2

  return (
    <LinearGradient
      colors={[from, to]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={{
        width: size,
        height: size,
        borderRadius: radius,
        alignItems: "center",
        justifyContent: "center",
      }}
      accessibilityLabel={`${displayName} avatar`}
    >
      <Text className="font-semibold text-white" style={{ fontSize: size * 0.38 }}>
        {initial}
      </Text>
    </LinearGradient>
  )
}

export function InitialGradientAvatar({
  photoUrl,
  displayName,
  avatarSeed,
  size = 48,
  initialFallback = "?",
}: InitialGradientAvatarProps) {
  const uri = resolveAssetUrl(photoUrl ?? null)
  const radius = size / 2
  const [imageFailed, setImageFailed] = useState(false)

  useEffect(() => {
    setImageFailed(false)
  }, [uri])

  if (uri && !imageFailed) {
    return (
      <Image
        key={uri}
        source={{ uri }}
        style={{ width: size, height: size, borderRadius: radius }}
        contentFit="cover"
        cachePolicy="none"
        accessibilityLabel={`${displayName} photo`}
        onError={() => setImageFailed(true)}
      />
    )
  }

  return (
    <GradientInitial
      displayName={displayName}
      avatarSeed={avatarSeed}
      size={size}
      initialFallback={initialFallback}
    />
  )
}