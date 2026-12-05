import { Pressable, Text, View } from "react-native"
import { SafeAreaView } from "react-native-safe-area-context"
import { Ionicons } from "@expo/vector-icons"
import { router } from "expo-router"

import { ChildSwitcherChip } from "../parent/child-switcher"

type ScreenHeaderProps = {
  title: string
  showBack?: boolean
  right?: React.ReactNode
}

export function ScreenHeader({ title, showBack, right }: ScreenHeaderProps) {
  return (
    <SafeAreaView edges={["top"]} className="bg-background">
      <View className="border-b border-border px-4 pb-3 pt-1">
        <View className="min-h-11 flex-row items-center gap-2">
          {showBack ? (
            <Pressable
              accessibilityLabel="Go back"
              onPress={() => router.back()}
              className="-ml-2 h-10 w-10 shrink-0 items-center justify-center"
            >
              <Ionicons name="chevron-back" size={22} color="#0A0A0A" />
            </Pressable>
          ) : null}
          <Text className="min-w-0 flex-1 text-left text-xl font-semibold text-foreground" numberOfLines={1}>
            {title}
          </Text>
          {right !== undefined ? (
            right ? <View className="shrink-0">{right}</View> : null
          ) : (
            <ChildSwitcherChip />
          )}
        </View>
      </View>
    </SafeAreaView>
  )
}