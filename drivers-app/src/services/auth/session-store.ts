import * as SecureStore from "expo-secure-store"

const SESSION_KEY = "mmk.driver.session"
const SCHOOL_KEY = "mmk.driver.school"

export type StoredDriverSession = {
  accessToken: string
  refreshToken: string
  absoluteExpiresAt: string
  schoolCode: string
}

function normalizeSchoolCode(code: string): string {
  return code.trim().toLowerCase()
}

export async function saveDriverSession(session: StoredDriverSession) {
  const normalized = { ...session, schoolCode: normalizeSchoolCode(session.schoolCode) }
  await SecureStore.setItemAsync(SESSION_KEY, JSON.stringify(normalized))
  await SecureStore.setItemAsync(SCHOOL_KEY, normalized.schoolCode)
}

export async function readDriverSession(): Promise<StoredDriverSession | null> {
  const raw = await SecureStore.getItemAsync(SESSION_KEY)
  if (!raw) {
    return null
  }
  return JSON.parse(raw) as StoredDriverSession
}

export async function clearDriverSession() {
  await SecureStore.deleteItemAsync(SESSION_KEY)
  await SecureStore.deleteItemAsync(SCHOOL_KEY)
}