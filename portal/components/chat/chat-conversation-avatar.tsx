import { IconUsersGroup } from "@tabler/icons-react"

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import type { ConversationAvatar } from "@/lib/chat/conversation-avatar-types"
import { chatGroupAvatarColor } from "@/lib/chat-group-avatar-color"
import { parentAvatarGradientStyle } from "@/lib/parent-avatar-gradient"
import { cn } from "@/lib/utils"

type ChatConversationAvatarProps = {
  avatar: ConversationAvatar
  size?: "sm" | "default" | "lg"
  className?: string
}

function parentInitial(displayName: string): string {
  return displayName.trim().charAt(0).toUpperCase() || "P"
}

export function ChatConversationAvatar({ avatar, size = "default", className }: ChatConversationAvatarProps) {
  if (avatar.kind === "class_group") {
    const backgroundColor = chatGroupAvatarColor(avatar.seed, avatar.colorIndex)
    const iconClass = size === "sm" ? "size-3.5" : size === "lg" ? "size-5" : "size-4"
    return (
      <div
        className={cn(
          "flex shrink-0 items-center justify-center rounded-full text-white",
          size === "sm" && "size-6",
          size === "default" && "size-8",
          size === "lg" && "size-10",
          className,
        )}
        style={{ backgroundColor }}
        aria-hidden
      >
        <IconUsersGroup className={iconClass} stroke={2} />
      </div>
    )
  }

  if (avatar.kind === "parent") {
    return (
      <Avatar size={size} className={className}>
        <AvatarFallback
          className="text-xs font-semibold text-white"
          style={parentAvatarGradientStyle(avatar.seed)}
        >
          {parentInitial(avatar.displayName)}
        </AvatarFallback>
      </Avatar>
    )
  }

  return (
    <Avatar size={size} className={className}>
      {avatar.photoUrl ? <AvatarImage src={avatar.photoUrl} alt={avatar.displayName} /> : null}
      <AvatarFallback className="text-xs font-medium">
        {avatar.displayName
          .split(/\s+/)
          .map((part) => part.charAt(0))
          .filter(Boolean)
          .slice(0, 2)
          .join("")
          .toUpperCase() || "T"}
      </AvatarFallback>
    </Avatar>
  )
}