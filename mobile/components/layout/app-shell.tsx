import type { ReactNode } from "react"
import { StyleSheet, View } from "react-native"

import { portalScreenBackground } from "../../lib/stack-screen-options"

/** Stable full-screen flex root so splash → app transition does not change layout geometry. */
export function AppShell({ children }: { children: ReactNode }) {
  return <View style={styles.root}>{children}</View>
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: portalScreenBackground,
  },
})