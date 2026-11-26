/** Development-only credential output. Never call in production. */
export function logDevPortalCredentials(
  tag: "TEACHER ACCOUNT CREATED" | "PARENT ACCOUNT CREATED" | "TEACHER PASSWORD RESET" | "PARENT PASSWORD RESET",
  details: {
    schoolCode: string
    displayName: string
    loginIdentifier: string
    temporaryPassword: string
  },
) {
  if (process.env.NODE_ENV === "production") {
    if (process.env.DEV_CREDENTIAL_LOGGING === "true") {
      throw new Error("DEV_CREDENTIAL_LOGGING cannot be enabled in production.")
    }
    return
  }
  if (process.env.DEV_CREDENTIAL_LOGGING !== "true") {
    return
  }
  console.info(
    `[DEV ONLY][${tag}]`,
    JSON.stringify({
      schoolCode: details.schoolCode,
      name: details.displayName,
      login: details.loginIdentifier,
      temporaryPassword: details.temporaryPassword,
    }),
  )
}