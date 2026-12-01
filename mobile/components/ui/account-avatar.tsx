import { Text, View } from "react-native"
import { LinearGradient } from "expo-linear-gradient"

import type { PortalUser } from "../../types/portal"
import { parentAvatarGradientColors } from "../../utils/parent-avatar-gradient"
import { PhotoAvatar } from "./photo-avatar"

export function AccountAvatar({ user, size = 48 }: { user: PortalUser; size?: number }) {
  if (user.role === "parent") {
    const [from, to] = parentAvatarGradientColors(user.entityId)
    const initial = user.displayName.trim().charAt(0).toUpperCase() || "P"
    const radius = size / 2
    return (
      <LinearGradient
        colors={[from, to]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={{ width: size, height: size, borderRadius: radius, alignItems: "center", justifyContent: "center" }}
      >
        <Text className="font-semibold text-white" style={{ fontSize: size * 0.38 }}>
          {initial}
        </Text>
      </LinearGradient>
    )
  }

  return <PhotoAvatar photoUrl={user.profilePhotoUrl} name={user.displayName} size={size} />
}

/** Avatar for “signed in as” when user is not yet loaded (skeleton placeholder). */
export function AccountAvatarPlaceholder({ size = 48 }: { size?: number }) {
  const radius = size / 2
  return <View style={{ width: size, height: size, borderRadius: radius }} className="bg-muted" />
}