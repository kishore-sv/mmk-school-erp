import { Image, type ImageProps } from "expo-image"
import { StyleSheet } from "react-native"

const DRIVER_APP_LOGO = require("@/assets/logo.png")

type AppLogoProps = {
  size?: number
} & Pick<ImageProps, "style">

export function AppLogo({ size = 96, style }: AppLogoProps) {
  return (
    <Image
      source={DRIVER_APP_LOGO}
      accessibilityLabel="MMK Driver logo"
      accessibilityIgnoresInvertColors
      style={[styles.logo, { width: size, height: size }, style]}
      contentFit="contain"
    />
  )
}

const styles = StyleSheet.create({
  logo: {
    alignSelf: "center",
  },
})