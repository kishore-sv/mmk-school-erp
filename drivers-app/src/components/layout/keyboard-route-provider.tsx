import type { ReactNode } from "react"
import { KeyboardProvider } from "react-native-keyboard-controller"

export function KeyboardRouteProvider({ children }: { children: ReactNode }) {
  return (
    <KeyboardProvider preload={false} statusBarTranslucent navigationBarTranslucent>
      {children}
    </KeyboardProvider>
  )
}