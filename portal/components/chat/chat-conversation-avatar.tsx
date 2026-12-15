import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import type { ConversationAvatar } from "@/lib/chat/conversation-avatar-types"
import { formatClassGroupAvatarLabel } from "@/lib/class-group-avatar-label"
import { chatGroupAvatarColor } from "@/lib/chat-group-avatar-color"
import { parentAvatarGradientStyle } from "@/lib/parent-avatar-gradient"
import { cn } from "@/lib/utils"

type ChatConversationAvatarProps = {
  avatar: ConversationAvatar
  size?: "sm" | "default" | "lg"
  className?: string
  gradeName?: string | null
  sectionName?: string | null
}

function parentInitial(displayName: string): string {
  return displayName.trim().charAt(0).toUpperCase() || "P"
}

export function ChatConversationAvatar({
  avatar,
  size = "default",
  className,
  gradeName,
  sectionName,
}: ChatConversationAvatarProps) {
  if (avatar.kind === "class_group") {
    const groupLabel =
      avatar.shortLabel?.trim() || formatClassGroupAvatarLabel(gradeName, sectionName)
    const backgroundColor = chatGroupAvatarColor(avatar.seed, avatar.colorIndex)
    const labelClass =
      size === "sm" ? "text-[8px]" : size === "lg" ? "text-[11px]" : "text-[9px]"
    return (
      <div
        className={cn(
          "flex shrink-0 items-center justify-center rounded-full font-semibold text-white",
          size === "sm" && "size-6 px-0.5",
          size === "default" && "size-8 px-0.5",
          size === "lg" && "size-10 px-1",
          labelClass,
          className,
        )}
        style={{ backgroundColor }}
        aria-hidden
      >
        <span className="max-w-full truncate leading-none">{groupLabel}</span>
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