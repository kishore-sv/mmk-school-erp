import { expect, test } from "bun:test"

import { applyFcmCredentialAliases, resolveFcmCredentials } from "./fcm-env"

test("FCM_* takes precedence over FIREBASE_*", () => {
  const resolution = resolveFcmCredentials({
    FCM_PROJECT_ID: "fcm-project",
    FCM_CLIENT_EMAIL: "fcm@example.com",
    FCM_PRIVATE_KEY: "fcm-key",
    FIREBASE_PROJECT_ID: "legacy-project",
    FIREBASE_CLIENT_EMAIL: "legacy@example.com",
    FIREBASE_PRIVATE_KEY: "legacy-key",
  })
  expect(resolution.configured).toBe(true)
  expect(resolution.credentialSource).toBe("fcm")
  expect(resolution.projectId).toBe("fcm-project")
})

test("FIREBASE_* legacy fallback resolves when FCM_* missing", () => {
  const resolution = resolveFcmCredentials({
    FIREBASE_PROJECT_ID: "legacy-project",
    FIREBASE_CLIENT_EMAIL: "legacy@example.com",
    FIREBASE_PRIVATE_KEY: "line1\\nline2",
  })
  expect(resolution.configured).toBe(true)
  expect(resolution.credentialSource).toBe("firebase_legacy")
  expect(resolution.privateKey).toContain("\n")
})

test("applyFcmCredentialAliases copies legacy into canonical keys", () => {
  const merged = applyFcmCredentialAliases({
    FIREBASE_PROJECT_ID: "p",
    FIREBASE_CLIENT_EMAIL: "e",
    FIREBASE_PRIVATE_KEY: "k",
  })
  expect(merged.FCM_PROJECT_ID).toBe("p")
  expect(merged.FCM_CLIENT_EMAIL).toBe("e")
  expect(merged.FCM_PRIVATE_KEY).toBe("k")
})

test("missing credentials report configured false", () => {
  const resolution = resolveFcmCredentials({})
  expect(resolution.configured).toBe(false)
  expect(resolution.credentialSource).toBe("none")
})