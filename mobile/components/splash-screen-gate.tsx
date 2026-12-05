import { useEffect, type ReactNode } from "react"
import { View } from "react-native"
import * as SplashScreen from "expo-splash-screen"

import { useAuth } from "../hooks/use-auth"
import { AppShell } from "./layout/app-shell"
import { MmkSplashView, SchoolSplashView } from "./splash/splash-views"
import { useSplashSequence } from "./splash/use-splash-sequence"

/** Hides the native splash, then MMK → school splashes until auth + branding are ready. */
export function SplashScreenGate({ children }: { children: ReactNode }) {
  const { ready } = useAuth()
  const { phase, schoolBrand, showApp } = useSplashSequence(ready)

  useEffect(() => {
    void SplashScreen.hideAsync().catch(() => {})
  }, [])

  if (!showApp) {
    return (
      <AppShell>
        <View className="flex-1 items-center justify-center bg-background">
          {phase === "school" && schoolBrand ? <SchoolSplashView school={schoolBrand} /> : <MmkSplashView />}
        </View>
      </AppShell>
    )
  }

  return <AppShell>{children}</AppShell>
}

/** Used for minimal debug bootstraps that skip `AuthProvider`. */
export function SplashScreenHideOnMount({ children }: { children: ReactNode }) {
  useEffect(() => {
    void SplashScreen.hideAsync().catch(() => {})
  }, [])
  return <AppShell>{children}</AppShell>
}