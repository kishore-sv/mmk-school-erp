import { useEffect, useState, type ReactNode } from "react"
import * as SplashScreen from "expo-splash-screen"

import { AppShell } from "@/components/layout/app-shell"
import { DriverSplashView } from "@/components/splash/driver-splash-view"

const MIN_SPLASH_MS = 400

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

/** Hides the native splash, shows branded driver splash, then renders the app. */
export function SplashScreenGate({ children }: { children: ReactNode }) {
  const [showApp, setShowApp] = useState(false)

  useEffect(() => {
    let cancelled = false

    void (async () => {
      const started = Date.now()
      await SplashScreen.hideAsync().catch(() => {})
      const elapsed = Date.now() - started
      await sleep(Math.max(0, MIN_SPLASH_MS - elapsed))
      if (!cancelled) {
        setShowApp(true)
      }
    })()

    return () => {
      cancelled = true
    }
  }, [])

  if (!showApp) {
    return (
      <AppShell>
        <DriverSplashView />
      </AppShell>
    )
  }

  return <>{children}</>
}