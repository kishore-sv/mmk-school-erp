import { Pressable, Text, View } from "react-native"
import { router } from "expo-router"
import { Ionicons } from "@expo/vector-icons"

import { useAuth } from "../../hooks/use-auth"
import { PrimaryButton } from "../ui/primary-button"

export type SettingsLink = {
  title: string
  href: string
  icon: keyof typeof Ionicons.glyphMap
}

export function SettingsHub({ links }: { links: SettingsLink[] }) {
  const { user, logout } = useAuth()
  return (
    <View className="gap-3 px-4 pt-4">
      <View className="rounded-2xl border border-border bg-background p-4">
        <Text className="text-sm text-muted-foreground">Signed in as</Text>
        <Text className="mt-1 text-lg font-semibold text-foreground">{user?.displayName}</Text>
        <Text className="text-sm text-muted-foreground">{user?.subtitle}</Text>
      </View>
      {links.map((link) => (
        <Pressable
          key={link.href}
          accessibilityRole="button"
          onPress={() => router.push(link.href as never)}
          className="flex-row items-center gap-3 rounded-xl border border-border bg-background px-4 py-3"
        >
          <View className="h-9 w-9 items-center justify-center rounded-lg bg-muted">
            <Ionicons name={link.icon} size={20} color="#525252" />
          </View>
          <Text className="flex-1 text-base text-foreground">{link.title}</Text>
          <Ionicons name="chevron-forward" size={18} color="#a3a3a3" />
        </Pressable>
      ))}
      <PrimaryButton label="Sign out" onPress={() => void logout()} />
    </View>
  )
}