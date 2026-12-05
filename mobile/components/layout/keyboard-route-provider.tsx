import type { ReactNode } from "react"
import { KeyboardProvider } from "react-native-keyboard-controller"

/**
 * Scope keyboard-controller edge-to-edge to login/chat routes only.
 * Avoid wrapping the whole app so dashboard/tabs keep stable, predictable safe areas.
 */
export function KeyboardRouteProvider({ children }: { children: ReactNode }) {
  return (
    <KeyboardProvider preload={false} statusBarTranslucent navigationBarTranslucent>
      {children}
    </KeyboardProvider>
  )
}