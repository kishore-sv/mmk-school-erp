/** Thrown when payment provider secrets cannot be encrypted (missing or invalid server key). */
export class FeeCredentialConfigError extends Error {
  readonly code = "FEE_CREDENTIALS_NOT_CONFIGURED" as const

  constructor(message: string) {
    super(message)
    this.name = "FeeCredentialConfigError"
  }
}