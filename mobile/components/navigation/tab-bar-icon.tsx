import { Ionicons } from "@expo/vector-icons"

type TabBarIconProps = {
  focused: boolean
  outline: keyof typeof Ionicons.glyphMap
  filled: keyof typeof Ionicons.glyphMap
}

export function TabBarIcon({ focused, outline, filled }: TabBarIconProps) {
  const name = focused ? filled : outline
  const color = focused ? "#625DF2" : "#737373"
  return <Ionicons name={name} size={22} color={color} />
}