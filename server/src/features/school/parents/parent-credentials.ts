import { hashInitialStudentPassword, initialPasswordFromDob } from "../students/student-credentials"

export async function hashInitialParentPasswordFromChildDob(dateOfBirth: string) {
  return hashInitialStudentPassword(dateOfBirth)
}

export function initialParentPasswordPlaintextFromChildDob(dateOfBirth: string) {
  return initialPasswordFromDob(dateOfBirth)
}