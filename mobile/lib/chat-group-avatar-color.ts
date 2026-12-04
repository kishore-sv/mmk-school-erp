/** Ten distinct class/section group avatar colors; index 11 wraps to color 0. */
export const CHAT_GROUP_AVATAR_COLORS = [
  "#6366f1",
  "#8b5cf6",
  "#0ea5e9",
  "#06b6d4",
  "#14b8a6",
  "#22c55e",
  "#eab308",
  "#f97316",
  "#ef4444",
  "#ec4899",
] as const

const COLOR_COUNT = CHAT_GROUP_AVATAR_COLORS.length

function hashString(value: string): number {
  let hash = 0
  for (let i = 0; i < value.length; i++) {
    hash = (hash * 31 + value.charCodeAt(i)) >>> 0
  }
  return hash
}

function colorAtIndex(index: number): string {
  const normalized = ((index % COLOR_COUNT) + COLOR_COUNT) % COLOR_COUNT
  return CHAT_GROUP_AVATAR_COLORS[normalized]!
}

export function chatGroupAvatarColor(seed: string, colorIndex?: number): string {
  if (colorIndex !== undefined && Number.isFinite(colorIndex)) {
    return colorAtIndex(colorIndex)
  }
  return colorAtIndex(hashString(seed))
}