export function personFirstInitial(displayName: string, fallback = "?"): string {
  const firstName = displayName.trim().split(/\s+/)[0] ?? ""
  return firstName.charAt(0).toUpperCase() || fallback
}