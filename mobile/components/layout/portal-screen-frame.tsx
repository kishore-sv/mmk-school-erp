import type { ReactNode } from "react"
import { StyleSheet, View } from "react-native"
import type { Edge } from "react-native-safe-area-context"
import { SafeAreaView } from "react-native-safe-area-context"

import { portalScreenBackground } from "../../lib/stack-screen-options"

type PortalScreenFrameProps = {
  children: ReactNode
  edges?: readonly Edge[]
}

/**
 * Single safe-area application for portal screens (not inside `KeyboardRouteProvider`).
 */
export function PortalScreenFrame({
  children,
  edges = ["top", "left", "right"] as const,
}: PortalScreenFrameProps) {
  return (
    <SafeAreaView edges={edges} style={styles.root}>
      <View style={styles.inner}>{children}</View>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: portalScreenBackground,
  },
  inner: {
    flex: 1,
    backgroundColor: portalScreenBackground,
  },
})