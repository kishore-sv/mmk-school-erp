export function applicantInitial(email: string | null): string {
  const source = email?.trim() || "?"
  return source.charAt(0).toUpperCase()
}