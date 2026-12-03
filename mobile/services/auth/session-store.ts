import * as SecureStore from "expo-secure-store"

import type { MobileSession, PortalUser } from "../../types/portal"
import { saveSchoolBrand, schoolBrandFromUser } from "./school-brand-cache"

const KEYS = {
  session: "mmk_mobile_session",
  user: "mmk_mobile_user",
  schoolCode: "mmk_last_school_code",
} as const

export async function saveSession(session: MobileSession, user: PortalUser): Promise<void> {
  await SecureStore.setItemAsync(KEYS.session, JSON.stringify(session))
  await SecureStore.setItemAsync(KEYS.user, JSON.stringify(user))
  await SecureStore.setItemAsync(KEYS.schoolCode, user.schoolCode.toLowerCase())
  await saveSchoolBrand(schoolBrandFromUser(user))
}

export async function clearSession(): Promise<void> {
  await SecureStore.deleteItemAsync(KEYS.session)
  await SecureStore.deleteItemAsync(KEYS.user)
}

export async function loadStoredSession(): Promise<{ session: MobileSession; user: PortalUser } | null> {
  const rawSession = await SecureStore.getItemAsync(KEYS.session)
  const rawUser = await SecureStore.getItemAsync(KEYS.user)
  if (!rawSession || !rawUser) {
    return null
  }
  try {
    return {
      session: JSON.parse(rawSession) as MobileSession,
      user: JSON.parse(rawUser) as PortalUser,
    }
  } catch {
    await clearSession()
    return null
  }
}

export async function loadLastSchoolCode(): Promise<string> {
  return (await SecureStore.getItemAsync(KEYS.schoolCode)) ?? ""
}