import { Pressable, Text, View } from "react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"
import { Ionicons } from "@expo/vector-icons"
import { router } from "expo-router"

type ScreenHeaderProps = {
  title: string
  showBack?: boolean
  right?: React.ReactNode
}

export function ScreenHeader({ title, showBack, right }: ScreenHeaderProps) {
  const insets = useSafeAreaInsets()
  return (
    <View style={{ paddingTop: insets.top }} className="border-b border-border bg-background px-4 pb-3">
      <View className="min-h-11 flex-row items-center justify-between">
        <View className="w-10">
          {showBack ? (
            <Pressable accessibilityLabel="Go back" onPress={() => router.back()} className="h-10 w-10 items-center justify-center">
              <Ionicons name="chevron-back" size={22} color="#0A0A0A" />
            </Pressable>
          ) : null}
        </View>
        <Text className="flex-1 text-center text-base font-semibold text-foreground">{title}</Text>
        <View className="w-10 items-end">{right}</View>
      </View>
    </View>
  )
}