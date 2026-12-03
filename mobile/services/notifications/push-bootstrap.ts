import * as Notifications from "expo-notifications"
import { AppState, Platform } from "react-native"

import { supportsNativePushSetup } from "../../lib/expo-push"

export const ANDROID_DEFAULT_NOTIFICATION_CHANNEL = "default"

let bootstrapped = false

/**
 * Idempotent setup for display of remote notifications (foreground + Android channel).
 * Call once at app root before auth.
 */
export async function ensurePushNotificationsBootstrapped(): Promise<void> {
  if (bootstrapped) {
    return
  }
  bootstrapped = true

  Notifications.setNotificationHandler({
    handleNotification: async () => {
      const foreground = AppState.currentState === "active"
      return {
        shouldShowBanner: !foreground,
        shouldShowList: !foreground,
        shouldPlaySound: !foreground,
        shouldSetBadge: true,
      }
    },
  })

  if (Platform.OS === "android" && supportsNativePushSetup()) {
    try {
      await Notifications.setNotificationChannelAsync(ANDROID_DEFAULT_NOTIFICATION_CHANNEL, {
        name: "Notifications",
        importance: Notifications.AndroidImportance.MAX,
        vibrationPattern: [0, 250, 250, 250],
        lightColor: "#2463EB",
        sound: "default",
        enableVibrate: true,
        showBadge: true,
      })
    } catch (error) {
      if (__DEV__) {
        console.warn("[push] Android notification channel setup skipped", error)
      }
    }
  }
}