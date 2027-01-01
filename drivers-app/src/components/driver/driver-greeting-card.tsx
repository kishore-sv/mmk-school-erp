import { Text, View } from "react-native"
import { LinearGradient } from "expo-linear-gradient"

import { DriverAvatar } from "@/components/ui/driver-avatar"

const GRADIENT = ["#7c3aed", "#4f46e5", "#0284c7"] as const

export function DriverGreetingCard({
  displayName,
  photoUrl,
  avatarSeed,
}: {
  displayName: string
  photoUrl: string | null | undefined
  avatarSeed?: string | null
}) {
  return (
    <LinearGradient colors={[...GRADIENT]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ borderRadius: 16 }}>
      <View className="flex-row items-center gap-3 p-4">
        <View className="rounded-full border-4 border-white/90">
          <DriverAvatar photoUrl={photoUrl} displayName={displayName} avatarSeed={avatarSeed} size={64} />
        </View>
        <View className="min-w-0 flex-1 gap-1">
          <Text className="text-xs font-semibold tracking-widest text-white/75 uppercase">Hello</Text>
          <Text className="text-xl font-semibold text-white" numberOfLines={2}>
            {displayName}
          </Text>
          <Text className="text-sm text-white/90">Welcome to MMK Driver App</Text>
        </View>
      </View>
    </LinearGradient>
  )
}