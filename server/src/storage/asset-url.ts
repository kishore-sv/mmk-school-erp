import { env } from "../config"
import { createStorageProvider } from "./index"

export async function assetUrl(key: string | null): Promise<string | null> {
  if (!key) {
    return null
  }
  const storage = createStorageProvider(env)
  const signed = await storage.createPresignedDownloadUrl({ bucket: "", key })
  return signed.url
}