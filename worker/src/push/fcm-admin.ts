import { createPrivateKey } from "node:crypto"

import type { App } from "firebase-admin/app"
import { getApps, initializeApp, cert, type ServiceAccount } from "firebase-admin/app"
import { getMessaging, type Messaging } from "firebase-admin/messaging"

import { normalizeFcmPrivateKey } from "../config/fcm-env"

export type FcmConfig = {
  projectId: string
  clientEmail: string
  privateKey: string
}

/** @deprecated Use normalizeFcmPrivateKey from config/fcm-env */
export function normalizePrivateKey(raw: string): string {
  return normalizeFcmPrivateKey(raw)
}

export function getFcmMessaging(config: FcmConfig): { messaging: Messaging; configured: true } | { configured: false; reason: string } {
  if (!config.projectId || !config.clientEmail || !config.privateKey) {
    return { configured: false, reason: "FCM credentials are not configured." }
  }
  const privateKey = normalizeFcmPrivateKey(config.privateKey)
  try {
    createPrivateKey(privateKey)
  } catch (error) {
    const detail = error instanceof Error ? error.message : "invalid PEM"
    return { configured: false, reason: `FCM private key could not be parsed: ${detail}` }
  }
  let app: App
  const existing = getApps()
  if (existing[0]) {
    app = existing[0]!
  } else {
    try {
      const serviceAccount: ServiceAccount = {
        projectId: config.projectId,
        clientEmail: config.clientEmail,
        privateKey,
      }
      app = initializeApp({ credential: cert(serviceAccount), projectId: config.projectId })
    } catch (error) {
      const detail = error instanceof Error ? error.message : "initialize failed"
      return { configured: false, reason: `FCM initialization failed: ${detail}` }
    }
  }
  return { messaging: getMessaging(app), configured: true }
}