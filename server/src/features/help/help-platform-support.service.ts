import { env } from "../../config"

export function getPlatformSupportContact() {
  const email = env.SUPPORT_EMAIL?.trim()
  const phone = env.SUPPORT_PHONE?.trim()
  const availability = env.SUPPORT_AVAILABILITY?.trim()
  return {
    email: email || null,
    phone: phone || null,
    availability: availability || null,
  }
}