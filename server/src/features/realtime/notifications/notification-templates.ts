import { ApiError } from "../../platform/errors"

const PLACEHOLDER_PATTERN = /\{([a-zA-Z][a-zA-Z0-9_]*)\}/g

export function renderNotificationTemplate(
  template: string,
  variables: Record<string, string>,
): string {
  return template.replace(PLACEHOLDER_PATTERN, (match, key: string) => {
    const value = variables[key]
    if (value === undefined || value === "") {
      return match
    }
    return value
  })
}

export function assertTemplateVariables(
  required: readonly string[],
  provided: Record<string, string>,
): void {
  const missing = required.filter((key) => !provided[key]?.trim())
  if (missing.length > 0) {
    throw new ApiError(400, "VALIDATION_ERROR", `Missing notification template variables: ${missing.join(", ")}`)
  }
}