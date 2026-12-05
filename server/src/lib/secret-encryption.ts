import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto"

import { FeeCredentialConfigError } from "./fee-credential-config-error"

const ALGORITHM = "aes-256-gcm"
const IV_BYTES = 12
const KEY_VERSION = "v1"

const DEV_TEST_FALLBACK_KEY =
  "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef"

function encryptionKeyFromEnv(): Buffer {
  let raw = process.env.FEE_CREDENTIAL_ENCRYPTION_KEY?.trim()
  if (!raw && (process.env.NODE_ENV === "test" || process.env.NODE_ENV === "development")) {
    raw = DEV_TEST_FALLBACK_KEY
  }
  if (!raw) {
    throw new FeeCredentialConfigError(
      "Payment provider credentials cannot be stored until FEE_CREDENTIAL_ENCRYPTION_KEY is set on the server (32-byte hex or base64).",
    )
  }
  if (/^[0-9a-fA-F]{64}$/.test(raw)) {
    return Buffer.from(raw, "hex")
  }
  const decoded = Buffer.from(raw, "base64")
  if (decoded.length !== 32) {
    throw new FeeCredentialConfigError("FEE_CREDENTIAL_ENCRYPTION_KEY must decode to exactly 32 bytes.")
  }
  return decoded
}

export type EncryptedSecretPayload = {
  ciphertext: string
  iv: string
  authTag: string
  keyVersion: string
}

export function encryptSecret(plaintext: string): EncryptedSecretPayload {
  const key = encryptionKeyFromEnv()
  const iv = randomBytes(IV_BYTES)
  const cipher = createCipheriv(ALGORITHM, key, iv)
  const encrypted = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()])
  const authTag = cipher.getAuthTag()
  return {
    ciphertext: encrypted.toString("base64"),
    iv: iv.toString("base64"),
    authTag: authTag.toString("base64"),
    keyVersion: KEY_VERSION,
  }
}

export function decryptSecret(payload: EncryptedSecretPayload): string {
  if (payload.keyVersion !== KEY_VERSION) {
    throw new Error(`Unsupported encryption key version: ${payload.keyVersion}`)
  }
  const key = encryptionKeyFromEnv()
  const decipher = createDecipheriv(ALGORITHM, key, Buffer.from(payload.iv, "base64"))
  decipher.setAuthTag(Buffer.from(payload.authTag, "base64"))
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(payload.ciphertext, "base64")),
    decipher.final(),
  ])
  return decrypted.toString("utf8")
}

export function maskSecret(secret: string): string {
  if (secret.length <= 4) {
    return "••••"
  }
  return `${"•".repeat(Math.min(secret.length - 4, 12))}${secret.slice(-4)}`
}