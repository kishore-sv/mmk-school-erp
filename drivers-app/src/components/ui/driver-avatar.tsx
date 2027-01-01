import { InitialGradientAvatar } from "@/components/ui/initial-gradient-avatar"

type DriverAvatarProps = {
  photoUrl: string | null | undefined
  displayName: string
  avatarSeed?: string | null
  size?: number
}

export function DriverAvatar({ photoUrl, displayName, avatarSeed, size = 48 }: DriverAvatarProps) {
  return (
    <InitialGradientAvatar
      photoUrl={photoUrl}
      displayName={displayName}
      avatarSeed={avatarSeed}
      size={size}
      initialFallback="D"
    />
  )
}