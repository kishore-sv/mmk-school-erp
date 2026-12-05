import { useSegments } from "expo-router"
import { useSafeAreaInsets } from "react-native-safe-area-context"

const DEFAULT_EXTRA = 24

/**
 * Bottom padding for scroll content. Tab screens should not add `insets.bottom` again
 * (the tab bar already clears the home indicator).
 */
export function useScrollBottomPadding(extra = DEFAULT_EXTRA) {
  const insets = useSafeAreaInsets()
  const segments = useSegments()
  const insideTabNavigator = segments.includes("(tabs)")
  return insideTabNavigator ? extra : insets.bottom + extra
}