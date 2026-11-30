/** Matches portal/lib/parent-avatar-gradient.ts — same parent → same gradient. */
export const PARENT_AVATAR_GRADIENT_COLORS = [
  ["#bef264", "#14b8a6"],
  ["#fda4af", "#c026d3"],
  ["#4ade80", "#2563eb"],
  ["#f9a8d4", "#9333ea"],
  ["#fcd34d", "#f43f5e"],
  ["#67e8f9", "#4f46e5"],
  ["#6ee7b7", "#0284c7"],
  ["#fdba74", "#db2777"],
  ["#a78bfa", "#06b6d4"],
  ["#86efac", "#7c3aed"],
] as const

function hashString(value: string): number {
  let hash = 0
  for (let i = 0; i < value.length; i++) {
    hash = (hash * 31 + value.charCodeAt(i)) >>> 0
  }
  return hash
}

export function parentAvatarGradientColors(seed: string): (typeof PARENT_AVATAR_GRADIENT_COLORS)[number] {
  const index = hashString(seed) % PARENT_AVATAR_GRADIENT_COLORS.length
  return PARENT_AVATAR_GRADIENT_COLORS[index]
}