import { Pressable, Text, View } from "react-native"
import { router } from "expo-router"

import { useAuth } from "../../hooks/use-auth"
import { PrimaryButton } from "../ui/primary-button"

type SettingsLink = { title: string; href: string }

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
          className="rounded-xl border border-border bg-background px-4 py-3"
        >
          <Text className="text-base text-foreground">{link.title}</Text>
        </Pressable>
      ))}
      <PrimaryButton label="Sign out" onPress={() => void logout()} />
    </View>
  )
}