export const APPLICANT_TOKEN_KEY = "mmk_admission_applicant_token"
const MAX_AGE_SECONDS = 14 * 24 * 60 * 60

export function readApplicantToken(): string | null {
  if (typeof window === "undefined") {
    return null
  }
  const fromStorage = window.localStorage.getItem(APPLICANT_TOKEN_KEY)
  if (fromStorage) {
    return fromStorage
  }
  const cookie = document.cookie
    .split("; ")
    .find((part) => part.startsWith(`${APPLICANT_TOKEN_KEY}=`))
    ?.slice(`${APPLICANT_TOKEN_KEY}=`.length)
  return cookie ? decodeURIComponent(cookie) : null
}

export function writeApplicantToken(token: string): void {
  window.localStorage.setItem(APPLICANT_TOKEN_KEY, token)
  document.cookie = `${APPLICANT_TOKEN_KEY}=${encodeURIComponent(token)}; path=/; max-age=${MAX_AGE_SECONDS}; samesite=lax`
}

export function clearApplicantToken(): void {
  window.localStorage.removeItem(APPLICANT_TOKEN_KEY)
  document.cookie = `${APPLICANT_TOKEN_KEY}=; path=/; max-age=0; samesite=lax`
}