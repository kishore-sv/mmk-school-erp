import type { ReactNode } from "react"
import { useColorScheme, View, type StyleProp, type ViewStyle } from "react-native"

import { ImageBackground } from "../ui/rn-image-background"

/** Matches portal chat wallpaper base (illustrations/school-chat-wallpaper.svg / school-chat-bg.png). */
export const CHAT_THREAD_PLAIN_BG = "#fafaf8"

const CHAT_WALLPAPER_IMAGE = require("../../assets/illustrations/school-chat-bg.png")

type ChatMessageWallpaperProps = {
  enabled: boolean
  style?: StyleProp<ViewStyle>
  children: ReactNode
}

export function ChatMessageWallpaper({ enabled, style, children }: ChatMessageWallpaperProps) {
  const colorScheme = useColorScheme()
  const showWallpaper = enabled && colorScheme !== "dark"

  if (!showWallpaper) {
    return (
      <View style={[{ flex: 1, minHeight: 0, backgroundColor: CHAT_THREAD_PLAIN_BG }, style]}>{children}</View>
    )
  }

  return (
    <ImageBackground
      source={CHAT_WALLPAPER_IMAGE}
      resizeMode="repeat"
      style={[{ flex: 1, minHeight: 0, backgroundColor: CHAT_THREAD_PLAIN_BG }, style]}
    >
      {children}
    </ImageBackground>
  )
}