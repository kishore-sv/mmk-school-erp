import { expect, test } from "bun:test"

import {
  applyFcmCredentialAliases,
  isLikelyFcmWebApiKey,
  resolveFcmCredentials,
  validateFcmPrivateKeyPem,
} from "./fcm-env"

const validPem =
  "-----BEGIN PRIVATE KEY-----\nMIIEvQIBADANBgkqhkiG9w0BAQEFAASCBKcwggSjAgEAAoIBAQC7\n-----END PRIVATE KEY-----\n"

test("worker resolves FIREBASE_* legacy credentials when PEM is valid", () => {
  const resolution = resolveFcmCredentials({
    FIREBASE_PROJECT_ID: "p",
    FIREBASE_CLIENT_EMAIL: "firebase-adminsdk@test.iam.gserviceaccount.com",
    FIREBASE_PRIVATE_KEY: validPem.replace(/\n/g, "\\n"),
  })
  expect(resolution.configured).toBe(true)
  expect(resolution.credentialSource).toBe("firebase_legacy")
})

test("rejects Web API key masquerading as private key", () => {
  const resolution = resolveFcmCredentials({
    FCM_PROJECT_ID: "mmkerp",
    FCM_CLIENT_EMAIL: "firebase-adminsdk@test.iam.gserviceaccount.com",
    FCM_PRIVATE_KEY: "AIzaSyDrz_Lq8ZaDb-BvdnQ36a7lQx-TOA208K0",
  })
  expect(resolution.configured).toBe(false)
  expect(resolution.configurationError).toContain("Web API key")
})

test("isLikelyFcmWebApiKey detects google-services api keys", () => {
  expect(isLikelyFcmWebApiKey("AIzaSyAbc")).toBe(true)
  expect(validateFcmPrivateKeyPem(validPem)).toBeNull()
})

test("worker applyFcmCredentialAliases is idempotent for FCM_*", () => {
  const merged = applyFcmCredentialAliases({
    FCM_PROJECT_ID: "p",
    FCM_CLIENT_EMAIL: "e",
    FCM_PRIVATE_KEY: "k",
    FIREBASE_PROJECT_ID: "legacy",
  })
  expect(merged.FCM_PROJECT_ID).toBe("p")
})