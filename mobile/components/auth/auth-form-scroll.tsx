import type { ReactNode } from "react"
import { StyleSheet, View } from "react-native"
import { KeyboardAwareScrollView } from "react-native-keyboard-controller"

/**
 * Auth forms need resize-friendly scrolling on Android production builds.
 * Pair with `android.softwareKeyboardLayoutMode: "resize"` in app.json.
 *
 * Used only under `(auth)` → `KeyboardRouteProvider`. Do not add SafeAreaView here.
 */
export function AuthFormScroll({ children }: { children: ReactNode }) {
  return (
    <View className="bg-background" style={styles.root}>
      <KeyboardAwareScrollView
        style={styles.scroll}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        bottomOffset={16}
        contentInsetAdjustmentBehavior="never"
        contentContainerStyle={styles.contentContainer}
      >
        {children}
      </KeyboardAwareScrollView>
    </View>
  )
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  scroll: {
    flex: 1,
    backgroundColor: "transparent",
  },
  contentContainer: {
    gap: 20,
    paddingHorizontal: 24,
    paddingTop: 24,
    paddingBottom: 24,
  },
})