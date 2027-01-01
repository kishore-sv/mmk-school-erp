import type { ReactNode } from "react"
import { StyleSheet, View } from "react-native"
import { KeyboardAwareScrollView } from "react-native-keyboard-controller"
import { useSafeAreaInsets } from "react-native-safe-area-context"

export function AuthFormScroll({ children }: { children: ReactNode }) {
  const insets = useSafeAreaInsets()

  return (
    <View className="flex-1 bg-background" style={styles.root}>
      <KeyboardAwareScrollView
        style={styles.scroll}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        bottomOffset={24}
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={[
          styles.contentContainer,
          { paddingTop: Math.max(insets.top, 16) + 8, paddingBottom: Math.max(insets.bottom, 16) + 24 },
        ]}
      >
        {children}
      </KeyboardAwareScrollView>
    </View>
  )
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: "#ffffff",
  },
  scroll: {
    flex: 1,
    backgroundColor: "transparent",
  },
  contentContainer: {
    gap: 20,
    paddingHorizontal: 24,
  },
})