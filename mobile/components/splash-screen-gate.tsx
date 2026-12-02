import { useEffect, type ReactNode } from "react"
import * as SplashScreen from "expo-splash-screen"

import { useAuth } from "../hooks/use-auth"

/** Hides the native splash once auth bootstrap finishes (`AuthProvider.ready`). */
export function SplashScreenGate({ children }: { children: ReactNode }) {
  const { ready } = useAuth()

  useEffect(() => {
    if (!ready) {
      return
    }
    void SplashScreen.hideAsync().catch(() => {})
  }, [ready])

  return children
}

/** Used for minimal debug bootstraps that skip `AuthProvider`. */
export function SplashScreenHideOnMount({ children }: { children: ReactNode }) {
  useEffect(() => {
    void SplashScreen.hideAsync().catch(() => {})
  }, [])
  return children
}