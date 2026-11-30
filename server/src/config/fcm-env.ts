export type FcmCredentialSource = "fcm" | "firebase_legacy" | "none"

export type FcmCredentialResolution = {
  projectId: string
  clientEmail: string
  privateKey: string
  configured: boolean
  credentialSource: FcmCredentialSource
}

export function normalizeFcmPrivateKey(raw: string): string {
  return raw.replace(/\\n/g, "\n")
}

/**
 * Canonical FCM credentials. `FCM_*` takes precedence over legacy `FIREBASE_*`.
 */
export function resolveFcmCredentials(env: NodeJS.ProcessEnv = process.env): FcmCredentialResolution {
  const fcmProject = env.FCM_PROJECT_ID?.trim() ?? ""
  const fcmEmail = env.FCM_CLIENT_EMAIL?.trim() ?? ""
  const fcmKey = env.FCM_PRIVATE_KEY?.trim() ?? ""

  if (fcmProject && fcmEmail && fcmKey) {
    return {
      projectId: fcmProject,
      clientEmail: fcmEmail,
      privateKey: normalizeFcmPrivateKey(fcmKey),
      configured: true,
      credentialSource: "fcm",
    }
  }

  const legacyProject = env.FIREBASE_PROJECT_ID?.trim() ?? ""
  const legacyEmail = env.FIREBASE_CLIENT_EMAIL?.trim() ?? ""
  const legacyKey = env.FIREBASE_PRIVATE_KEY?.trim() ?? ""

  if (legacyProject && legacyEmail && legacyKey) {
    return {
      projectId: legacyProject,
      clientEmail: legacyEmail,
      privateKey: normalizeFcmPrivateKey(legacyKey),
      configured: true,
      credentialSource: "firebase_legacy",
    }
  }

  return {
    projectId: "",
    clientEmail: "",
    privateKey: "",
    configured: false,
    credentialSource: "none",
  }
}

export function applyFcmCredentialAliases(env: NodeJS.ProcessEnv): NodeJS.ProcessEnv {
  const merged: NodeJS.ProcessEnv = { ...env }
  if (!merged.FCM_PROJECT_ID?.trim() && merged.FIREBASE_PROJECT_ID?.trim()) {
    merged.FCM_PROJECT_ID = merged.FIREBASE_PROJECT_ID
  }
  if (!merged.FCM_CLIENT_EMAIL?.trim() && merged.FIREBASE_CLIENT_EMAIL?.trim()) {
    merged.FCM_CLIENT_EMAIL = merged.FIREBASE_CLIENT_EMAIL
  }
  if (!merged.FCM_PRIVATE_KEY?.trim() && merged.FIREBASE_PRIVATE_KEY?.trim()) {
    merged.FCM_PRIVATE_KEY = merged.FIREBASE_PRIVATE_KEY
  }
  return merged
}