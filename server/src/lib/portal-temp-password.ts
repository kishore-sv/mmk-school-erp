import { randomBytes } from "node:crypto"

import { hashPassword } from "../features/platform/auth/password"

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789"

export function generateTemporaryPassword(length = 14): string {
  const bytes = randomBytes(length)
  let result = ""
  for (let index = 0; index < length; index++) {
    result += ALPHABET[bytes[index]! % ALPHABET.length]
  }
  return result
}

export async function hashTemporaryPassword(plain: string): Promise<string> {
  return hashPassword(plain)
}