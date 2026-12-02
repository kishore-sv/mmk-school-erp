import { useEffect, type ReactNode } from "react"
import { Image, View } from "react-native"
import * as SplashScreen from "expo-splash-screen"

import { useAuth } from "../hooks/use-auth"

const ICON_SIZE = 112
/** ~rounded-md */
const ICON_RADIUS = 10
/** ~rounded-lg on the card */
const CARD_RADIUS = 12

function BrandedSplashIcon() {
  return (
    <View
      className="border border-border bg-background p-2"
      style={{
        borderRadius: CARD_RADIUS,
        shadowColor: "#000",
        shadowOpacity: 0.06,
        shadowRadius: 10,
        shadowOffset: { width: 0, height: 3 },
        elevation: 3,
      }}
    >
      <Image
        source={require("../assets/icon.png")}
        accessibilityLabel="MMK School"
        style={{
          width: ICON_SIZE,
          height: ICON_SIZE,
          borderRadius: ICON_RADIUS,
        }}
        resizeMode="cover"
      />
    </View>
  )
}

/** Hides the native splash and shows a branded icon until auth bootstrap finishes. */
export function SplashScreenGate({ children }: { children: ReactNode }) {
  const { ready } = useAuth()

  useEffect(() => {
    void SplashScreen.hideAsync().catch(() => {})
  }, [])

  if (!ready) {
    return (
      <View className="flex-1 items-center justify-center bg-background">
        <BrandedSplashIcon />
      </View>
    )
  }

  return children
}

/** Used for minimal debug bootstraps that skip `AuthProvider`. */
export function SplashScreenHideOnMount({ children }: { children: ReactNode }) {
  useEffect(() => {
    void SplashScreen.hideAsync().catch(() => {})
  }, [])
  return children
}