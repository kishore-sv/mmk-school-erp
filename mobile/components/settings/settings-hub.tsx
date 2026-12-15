import { useState } from "react"
import { Pressable, Text, View } from "react-native"
import { router } from "expo-router"
import { Ionicons } from "@expo/vector-icons"

import { useAuth } from "../../hooks/use-auth"
import { AccountAvatar } from "../ui/account-avatar"
import { PrimaryButton } from "../ui/primary-button"

export type SettingsLink = {
  title: string
  href: string
  icon: keyof typeof Ionicons.glyphMap
  /** When true, show a small red dot on the icon (e.g. unread announcements). */
  showUnreadDot?: boolean
}

export function SettingsHub({ links }: { links: SettingsLink[] }) {
  const { user, logout } = useAuth()
  const [signingOut, setSigningOut] = useState(false)

  const handleSignOut = async () => {
    if (signingOut) {
      return
    }
    setSigningOut(true)
    try {
      await logout()
    } finally {
      setSigningOut(false)
    }
  }

  return (
    <View className="gap-3 px-4 pt-4">
      <View className="rounded-2xl border border-border bg-background p-4">
        <Text className="text-sm text-muted-foreground">Signed in as</Text>
        {user ? (
          <View className="mt-3 flex-row items-center gap-3">
            <AccountAvatar user={user} size={52} />
            <View className="min-w-0 flex-1">
              <Text className="text-lg font-semibold text-foreground" numberOfLines={2}>
                {user.displayName}
              </Text>
              <Text className="mt-0.5 text-sm text-muted-foreground">{user.loginUsername}</Text>
              {user.subtitle ? (
                <Text className="mt-0.5 text-xs text-muted-foreground" numberOfLines={2}>
                  {user.subtitle}
                </Text>
              ) : null}
            </View>
          </View>
        ) : null}
      </View>
      {links.map((link) => (
        <Pressable
          key={link.href}
          accessibilityRole="button"
          onPress={() => router.push(link.href as never)}
          className="flex-row items-center gap-3 rounded-xl border border-border bg-background px-4 py-3"
        >
          <View className="relative h-9 w-9 items-center justify-center rounded-lg bg-muted">
            <Ionicons name={link.icon} size={20} color="#525252" />
            {link.showUnreadDot ? (
              <View className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full bg-destructive" />
            ) : null}
          </View>
          <Text className="flex-1 text-base text-foreground">{link.title}</Text>
          <Ionicons name="chevron-forward" size={18} color="#a3a3a3" />
        </Pressable>
      ))}
      <PrimaryButton label="Sign out" loading={signingOut} onPress={() => void handleSignOut()} />
    </View>
  )
}