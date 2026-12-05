import { Platform } from "react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"

const TAB_BAR_CONTENT_HEIGHT = Platform.OS === "ios" ? 49 : 56

/** Single bottom inset on the tab bar (not on every screen). */
export function usePortalTabBarStyle() {
  const insets = useSafeAreaInsets()
  return {
    tabBarStyle: {
      backgroundColor: "#ffffff",
      borderTopColor: "#e5e7eb",
      paddingTop: 6,
      paddingBottom: Math.max(insets.bottom, 6),
      height: TAB_BAR_CONTENT_HEIGHT + Math.max(insets.bottom, 6) + 6,
    },
  } as const
}