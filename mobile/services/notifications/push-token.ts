import * as Notifications from "expo-notifications"
import Constants from "expo-constants"
import { Platform } from "react-native"

import { mobileApi } from "../api/client"
import { getStableDeviceId } from "../realtime/device-id"

/**
 * Returns the **native** device push token (FCM on Android, APNs on iOS).
 * Requires a development or production native build — not Expo Go.
 */
export async function getNativeDevicePushToken(): Promise<string | null> {
  if (Platform.OS === "web") {
    return null
  }
  if (Constants.appOwnership === "expo") {
    return null
  }
  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync("default", {
      name: "Notifications",
      importance: Notifications.AndroidImportance.MAX,
    })
  }
  const { status: existing } = await Notifications.getPermissionsAsync()
  let finalStatus = existing
  if (existing !== "granted") {
    const { status } = await Notifications.requestPermissionsAsync()
    finalStatus = status
  }
  if (finalStatus !== "granted") {
    if (__DEV__) {
      console.warn("[push] notification permission not granted")
    }
    return null
  }
  const devicePush = await Notifications.getDevicePushTokenAsync()
  const token = typeof devicePush.data === "string" ? devicePush.data : null
  if (!token || token.startsWith("ExponentPushToken")) {
    if (__DEV__) {
      console.warn("[push] native FCM/APNs token unavailable (use a dev/production build, not Expo Go)")
    }
    return null
  }
  return token
}

export async function registerNativePushTokenWithServer(
  schoolCode: string,
  accessToken: string,
): Promise<void> {
  const token = await getNativeDevicePushToken()
  if (!token) {
    return
  }
  const deviceId = await getStableDeviceId()
  const platform = Platform.OS === "ios" ? "ios" : Platform.OS === "android" ? "android" : "web"
  await mobileApi("/v1/mobile/portal/realtime/push-tokens", {
    schoolCode,
    accessToken,
    method: "POST",
    body: JSON.stringify({ token, platform, deviceId }),
  })
}

export async function deactivatePushTokenOnServer(
  schoolCode: string,
  accessToken: string,
  token: string,
): Promise<void> {
  await mobileApi("/v1/mobile/portal/realtime/push-tokens/deactivate", {
    schoolCode,
    accessToken,
    method: "POST",
    body: JSON.stringify({ token }),
  })
}