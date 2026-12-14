import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto"

/** Paytm's official Node checksum helper (inlined to avoid optional deploy gaps). */
const PAYTM_AES_IV = "@@@@&&&&####$$$$"

function encrypt(input: string, key: string): string {
  const cipher = createCipheriv("aes-128-cbc", key, PAYTM_AES_IV)
  let encrypted = cipher.update(input, "binary", "base64")
  encrypted += cipher.final("base64")
  return encrypted
}

function decrypt(encrypted: string, key: string): string {
  const decipher = createDecipheriv("aes-128-cbc", key, PAYTM_AES_IV)
  let decrypted = decipher.update(encrypted, "base64", "binary")
  try {
    decrypted += decipher.final("binary")
  } catch {
    // Paytm SDK swallows final() errors
  }
  return decrypted
}

function getStringByParams(params: Record<string, string>): string {
  const data: Record<string, string> = {}
  for (const key of Object.keys(params).sort()) {
    const value = params[key]
    data[key] = value !== null && value !== undefined ? String(value) : ""
  }
  return Object.values(data).join("|")
}

function calculateHash(params: string, salt: string): string {
  const finalString = `${params}|${salt}`
  return createHash("sha256").update(finalString).digest("hex") + salt
}

function calculateChecksum(params: string, key: string, salt: string): string {
  const hashString = calculateHash(params, salt)
  return encrypt(hashString, key)
}

function generateRandomString(length: number): Promise<string> {
  return new Promise((resolve, reject) => {
    randomBytes((length * 3.0) / 4.0, (err, buf) => {
      if (err) {
        reject(err)
        return
      }
      resolve(buf.toString("base64"))
    })
  })
}

async function generateSignatureByString(params: string, key: string): Promise<string> {
  const salt = await generateRandomString(4)
  return calculateChecksum(params, key, salt)
}

export async function generatePaytmSignature(
  params: Record<string, string> | string,
  key: string,
): Promise<string> {
  const payload = typeof params === "string" ? params : getStringByParams(params)
  return generateSignatureByString(payload, key)
}

export function verifyPaytmSignature(params: Record<string, string> | string, key: string, checksum: string): boolean {
  const payload =
    typeof params === "string"
      ? params
      : getStringByParams(
          Object.fromEntries(
            Object.entries(params as Record<string, string>).filter(([k]) => k !== "CHECKSUMHASH"),
          ),
        )
  const paytmHash = decrypt(checksum, key)
  const salt = paytmHash.slice(-4)
  return paytmHash === calculateHash(payload, salt)
}