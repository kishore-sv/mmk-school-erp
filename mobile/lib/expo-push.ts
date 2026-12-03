import Constants from "expo-constants"
import { Platform } from "react-native"

/** Expo Go cannot use native push channels / device tokens reliably. */
export function supportsNativePushSetup(): boolean {
  return Platform.OS !== "web" && Constants.appOwnership !== "expo"
}