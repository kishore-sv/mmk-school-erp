import { StyleSheet, Text, View } from "react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"

import { AppLogo } from "@/components/brand/app-logo"
import { APP_THEME } from "@/lib/theme-colors"

const LOGO_SIZE = 136

/** Driver app splash: centered logo with MMK mark at the bottom. */
export function DriverSplashView() {
  const insets = useSafeAreaInsets()

  return (
    <View style={styles.root} accessibilityRole="summary" accessibilityLabel="Loading MMK Driver">
      <View style={styles.center}>
        <AppLogo size={LOGO_SIZE} />
      </View>
      <Text
        style={[styles.brandMark, { paddingBottom: Math.max(insets.bottom, 24) }]}
        accessibilityElementsHidden
        importantForAccessibility="no"
      >
        mmk
      </Text>
    </View>
  )
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: APP_THEME.background,
  },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  brandMark: {
    textAlign: "center",
    fontSize: 15,
    fontWeight: "600",
    letterSpacing: 4,
    textTransform: "lowercase",
    color: APP_THEME.mutedForeground,
  },
})