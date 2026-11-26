import { normalizeParentLoginPhone } from "../../../lib/phone-normalize"
import { generateTemporaryPassword, hashTemporaryPassword } from "../../../lib/portal-temp-password"

export function parentLoginUsernameFromPhone(phone: string): string {
  return normalizeParentLoginPhone(phone)
}

export async function createParentPortalPassword(): Promise<{ plain: string; hash: string }> {
  const plain = generateTemporaryPassword()
  const hash = await hashTemporaryPassword(plain)
  return { plain, hash }
}