import * as SecureStore from "expo-secure-store"

const STORAGE_KEY = "mmk.device.installation_id"

function createInstallationId(): string {
  if (typeof globalThis.crypto?.randomUUID === "function") {
    return globalThis.crypto.randomUUID()
  }
  return `mmk-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`
}

export async function getStableDeviceId(): Promise<string> {
  const existing = await SecureStore.getItemAsync(STORAGE_KEY)
  if (existing && /^[a-zA-Z0-9._:-]{1,128}$/.test(existing)) {
    return existing
  }
  const id = createInstallationId()
  await SecureStore.setItemAsync(STORAGE_KEY, id)
  return id
}