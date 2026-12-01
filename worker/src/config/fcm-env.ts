export type FcmCredentialSource = "fcm" | "firebase_legacy" | "none"

export type FcmCredentialResolution = {
  projectId: string
  clientEmail: string
  privateKey: string
  configured: boolean
  credentialSource: FcmCredentialSource
  /** Set when vars are present but invalid (e.g. Web API key instead of service account PEM). */
  configurationError?: string
}

export function normalizeFcmPrivateKey(raw: string): string {
  return raw.replace(/\\n/g, "\n")
}

const PEM_PRIVATE_KEY_START = "-----BEGIN"

export function isLikelyFcmWebApiKey(raw: string): boolean {
  const trimmed = raw.trim()
  return trimmed.startsWith("AIza") && !trimmed.includes(PEM_PRIVATE_KEY_START)
}

export function validateFcmPrivateKeyPem(normalizedKey: string): string | null {
  const key = normalizedKey.trim()
  if (!key) {
    return "FCM_PRIVATE_KEY is empty."
  }
  if (isLikelyFcmWebApiKey(key)) {
    return (
      "FCM_PRIVATE_KEY looks like the Web API key from google-services.json. " +
      "Use the service account private_key PEM from Firebase Console → Project settings → Service accounts → Generate new private key."
    )
  }
  if (!key.startsWith(PEM_PRIVATE_KEY_START)) {
    return "FCM_PRIVATE_KEY must be a PEM private key starting with -----BEGIN."
  }
  return null
}

export function validateFcmClientEmail(email: string): string | null {
  const trimmed = email.trim()
  if (!trimmed.includes("@")) {
    return "FCM_CLIENT_EMAIL must be a service account email (e.g. firebase-adminsdk-…@….iam.gserviceaccount.com)."
  }
  if (!trimmed.endsWith(".iam.gserviceaccount.com") && !trimmed.endsWith("@gserviceaccount.com")) {
    return (
      "FCM_CLIENT_EMAIL should be the service account client_email from the Firebase JSON key file, " +
      "not a personal Gmail address."
    )
  }
  return null
}

function resolveConfiguredFcm(
  projectId: string,
  clientEmail: string,
  privateKey: string,
  credentialSource: Exclude<FcmCredentialSource, "none">,
): FcmCredentialResolution {
  const normalizedKey = normalizeFcmPrivateKey(privateKey)
  const emailError = validateFcmClientEmail(clientEmail)
  if (emailError) {
    return {
      projectId,
      clientEmail,
      privateKey: normalizedKey,
      configured: false,
      credentialSource,
      configurationError: emailError,
    }
  }
  const keyError = validateFcmPrivateKeyPem(normalizedKey)
  if (keyError) {
    return {
      projectId,
      clientEmail,
      privateKey: normalizedKey,
      configured: false,
      credentialSource,
      configurationError: keyError,
    }
  }
  return {
    projectId,
    clientEmail,
    privateKey: normalizedKey,
    configured: true,
    credentialSource,
  }
}

/** `FCM_*` takes precedence over legacy `FIREBASE_*`. */
export function resolveFcmCredentials(env: NodeJS.ProcessEnv = process.env): FcmCredentialResolution {
  const fcmProject = env.FCM_PROJECT_ID?.trim() ?? ""
  const fcmEmail = env.FCM_CLIENT_EMAIL?.trim() ?? ""
  const fcmKey = env.FCM_PRIVATE_KEY?.trim() ?? ""

  if (fcmProject && fcmEmail && fcmKey) {
    return resolveConfiguredFcm(fcmProject, fcmEmail, fcmKey, "fcm")
  }

  const legacyProject = env.FIREBASE_PROJECT_ID?.trim() ?? ""
  const legacyEmail = env.FIREBASE_CLIENT_EMAIL?.trim() ?? ""
  const legacyKey = env.FIREBASE_PRIVATE_KEY?.trim() ?? ""

  if (legacyProject && legacyEmail && legacyKey) {
    return resolveConfiguredFcm(legacyProject, legacyEmail, legacyKey, "firebase_legacy")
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