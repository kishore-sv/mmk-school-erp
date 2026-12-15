import type { ReactNode } from "react"
import {
  Image,
  StyleSheet,
  View,
  type ImageProps,
  type ImageStyle,
  type StyleProp,
  type ViewStyle,
} from "react-native"

export type RnImageBackgroundProps = ImageProps & {
  style?: StyleProp<ViewStyle>
  imageStyle?: StyleProp<ImageStyle>
  children?: ReactNode
}

/** RN 0.88+ replacement for deprecated `ImageBackground`. */
export function RnImageBackground({
  style,
  imageStyle,
  children,
  ...props
}: RnImageBackgroundProps) {
  return (
    <View style={style}>
      <Image {...props} style={[StyleSheet.absoluteFill, imageStyle]} />
      {children}
    </View>
  )
}

/** Same API as legacy ImageBackground for interop / patches. */
export const ImageBackground = RnImageBackground