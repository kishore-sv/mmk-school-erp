export function parseSocketDeviceId(raw: unknown): string {
  if (typeof raw !== "string" || raw.length < 1 || raw.length > 128) {
    return "default"
  }
  if (!/^[a-zA-Z0-9._:-]+$/.test(raw)) {
    return "default"
  }
  return raw
}