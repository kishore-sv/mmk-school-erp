import type { ReactNode } from "react"
import { StyleSheet, View } from "react-native"

import { portalScreenBackground } from "@/lib/stack-screen-options"

/** Full-screen flex root so screens always fill the window even if NativeWind is not applied yet. */
export function AppShell({ children }: { children: ReactNode }) {
  return <View style={styles.root}>{children}</View>
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: portalScreenBackground,
  },
})