import { generateTemporaryPassword, hashTemporaryPassword } from "../../../lib/portal-temp-password"

export function normalizeTeacherLoginUsername(workEmail: string): string {
  return workEmail.trim().toLowerCase()
}

export async function createTeacherPortalPassword(): Promise<{ plain: string; hash: string }> {
  const plain = generateTemporaryPassword()
  const hash = await hashTemporaryPassword(plain)
  return { plain, hash }
}