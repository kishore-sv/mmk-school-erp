import type { ReactNode } from "react"
import { Pressable, StyleSheet, Text, View } from "react-native"
import { SafeAreaView } from "react-native-safe-area-context"
import { Ionicons } from "@expo/vector-icons"
import { router } from "expo-router"

import { APP_THEME } from "@/lib/theme-colors"

type ScreenHeaderProps = {
  title: string
  showBack?: boolean
  right?: ReactNode
}

export function ScreenHeader({ title, showBack, right }: ScreenHeaderProps) {
  return (
    <SafeAreaView edges={["top"]} className="bg-background" style={styles.safe}>
      <View className="border-b border-border px-4 pb-3 pt-1" style={styles.bar}>
        <View className="min-h-11 flex-row items-center gap-2" style={styles.row}>
          {showBack ? (
            <Pressable
              accessibilityLabel="Go back"
              onPress={() => router.back()}
              className="-ml-2 h-10 w-10 shrink-0 items-center justify-center"
            >
              <Ionicons name="chevron-back" size={22} color={APP_THEME.foreground} />
            </Pressable>
          ) : null}
          <Text
            className="min-w-0 flex-1 text-left text-xl font-semibold text-foreground"
            style={styles.title}
            numberOfLines={1}
          >
            {title}
          </Text>
          {right ? <View className="shrink-0">{right}</View> : null}
        </View>
      </View>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safe: {
    backgroundColor: "#ffffff",
  },
  bar: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: APP_THEME.border,
    paddingHorizontal: 16,
    paddingBottom: 12,
    paddingTop: 4,
  },
  row: {
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  title: {
    flex: 1,
    fontSize: 20,
    fontWeight: "600",
    color: APP_THEME.foreground,
  },
})