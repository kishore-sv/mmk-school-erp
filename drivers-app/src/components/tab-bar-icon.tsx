import type { ColorValue } from "react-native"
import { Ionicons } from "@expo/vector-icons"
import FontAwesome from "@expo/vector-icons/FontAwesome"

function resolveTabBarColor(color: ColorValue): string {
  return typeof color === "string" ? color : "#737373"
}

type TabBarIconProps = {
  focused: boolean
  color: ColorValue
  outline: keyof typeof Ionicons.glyphMap
  filled: keyof typeof Ionicons.glyphMap
}

export function TabBarIcon({ focused, color, outline, filled }: TabBarIconProps) {
  const name = focused ? filled : outline
  return <Ionicons name={name} size={22} color={resolveTabBarColor(color)} />
}

export function TabBarFontAwesomeIcon({
  name,
  color,
  size = 22,
}: {
  name: keyof typeof FontAwesome.glyphMap
  color: ColorValue
  size?: number
}) {
  return <FontAwesome name={name} size={size} color={resolveTabBarColor(color)} />
}