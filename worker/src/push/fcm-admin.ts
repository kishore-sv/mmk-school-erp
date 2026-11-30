import type { App } from "firebase-admin/app"
import { getApps, initializeApp, cert, type ServiceAccount } from "firebase-admin/app"
import { getMessaging, type Messaging } from "firebase-admin/messaging"

export type FcmConfig = {
  projectId: string
  clientEmail: string
  privateKey: string
}

export function normalizePrivateKey(raw: string): string {
  return raw.replace(/\\n/g, "\n")
}

export function getFcmMessaging(config: FcmConfig): { messaging: Messaging; configured: true } | { configured: false; reason: string } {
  if (!config.projectId || !config.clientEmail || !config.privateKey) {
    return { configured: false, reason: "FCM credentials are not configured." }
  }
  let app: App
  const existing = getApps()
  if (existing[0]) {
    app = existing[0]!
  } else {
    const serviceAccount: ServiceAccount = {
      projectId: config.projectId,
      clientEmail: config.clientEmail,
      privateKey: normalizePrivateKey(config.privateKey),
    }
    app = initializeApp({ credential: cert(serviceAccount), projectId: config.projectId })
  }
  return { messaging: getMessaging(app), configured: true }
}