import { Text, View } from "react-native"
import { LinearGradient } from "expo-linear-gradient"

import { formatClassGroupAvatarLabel } from "../../lib/class-group-avatar-label"
import { chatGroupAvatarColor } from "../../lib/chat-group-avatar-color"
import type { ConversationAvatar } from "../../types/chat-avatar"
import { parentAvatarGradientColors } from "../../utils/parent-avatar-gradient"
import { PhotoAvatar } from "../ui/photo-avatar"

type ChatConversationAvatarProps = {
  avatar: ConversationAvatar
  size?: number
  gradeName?: string | null
  sectionName?: string | null
}

function parentInitial(displayName: string): string {
  return displayName.trim().charAt(0).toUpperCase() || "P"
}

export function ChatConversationAvatar({
  avatar,
  size = 48,
  gradeName,
  sectionName,
}: ChatConversationAvatarProps) {
  const radius = size / 2

  if (avatar.kind === "class_group") {
    const groupLabel =
      avatar.shortLabel?.trim() || formatClassGroupAvatarLabel(gradeName, sectionName)
    return (
      <View
        style={{
          width: size,
          height: size,
          borderRadius: radius,
          backgroundColor: chatGroupAvatarColor(avatar.seed, avatar.colorIndex),
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Text
          className="font-semibold text-white"
          style={{ fontSize: Math.max(10, Math.round(size * 0.26)) }}
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.65}
        >
          {groupLabel}
        </Text>
      </View>
    )
  }

  if (avatar.kind === "parent") {
    const [from, to] = parentAvatarGradientColors(avatar.seed)
    return (
      <LinearGradient
        colors={[from, to]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={{ width: size, height: size, borderRadius: radius, alignItems: "center", justifyContent: "center" }}
      >
        <Text className="font-semibold text-white" style={{ fontSize: size * 0.38 }}>
          {parentInitial(avatar.displayName)}
        </Text>
      </LinearGradient>
    )
  }

  return <PhotoAvatar photoUrl={avatar.photoUrl} name={avatar.displayName} size={size} />
}