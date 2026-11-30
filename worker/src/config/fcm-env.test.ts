import { expect, test } from "bun:test"

import { applyFcmCredentialAliases, resolveFcmCredentials } from "./fcm-env"

test("worker resolves FIREBASE_* legacy credentials", () => {
  const resolution = resolveFcmCredentials({
    FIREBASE_PROJECT_ID: "p",
    FIREBASE_CLIENT_EMAIL: "e@x.com",
    FIREBASE_PRIVATE_KEY: "key",
  })
  expect(resolution.configured).toBe(true)
  expect(resolution.credentialSource).toBe("firebase_legacy")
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