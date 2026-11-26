import { ApiError } from "../../platform/errors"
import { hashPassword } from "../../platform/auth/password"

/** Initial Student Portal password from date of birth: DDMMYYYY (e.g. 15 Aug 2012 → 15082012). */
export function initialPasswordFromDob(dateOfBirth: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateOfBirth)
  if (!match) {
    throw new ApiError(400, "INVALID_DOB", "Enter a valid date of birth (YYYY-MM-DD).")
  }
  const [, year, month, day] = match
  return `${day}${month}${year}`
}

export async function hashInitialStudentPassword(dateOfBirth: string): Promise<string> {
  return hashPassword(initialPasswordFromDob(dateOfBirth))
}