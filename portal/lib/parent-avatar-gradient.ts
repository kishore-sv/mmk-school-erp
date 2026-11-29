import type { CSSProperties } from "react"

/** Deterministic parent footer avatars — same parent always gets the same gradient. */
export const PARENT_AVATAR_GRADIENTS = [
  "linear-gradient(135deg, #bef264 0%, #14b8a6 100%)",
  "linear-gradient(135deg, #fda4af 0%, #c026d3 100%)",
  "linear-gradient(135deg, #4ade80 0%, #2563eb 100%)",
  "linear-gradient(135deg, #f9a8d4 0%, #9333ea 100%)",
  "linear-gradient(135deg, #fcd34d 0%, #f43f5e 100%)",
  "linear-gradient(135deg, #67e8f9 0%, #4f46e5 100%)",
  "linear-gradient(135deg, #6ee7b7 0%, #0284c7 100%)",
  "linear-gradient(135deg, #fdba74 0%, #db2777 100%)",
  "linear-gradient(135deg, #a78bfa 0%, #06b6d4 100%)",
  "linear-gradient(135deg, #86efac 0%, #7c3aed 100%)",
] as const

function hashString(value: string): number {
  let hash = 0
  for (let i = 0; i < value.length; i++) {
    hash = (hash * 31 + value.charCodeAt(i)) >>> 0
  }
  return hash
}

export function parentAvatarGradientStyle(seed: string): CSSProperties {
  const index = hashString(seed) % PARENT_AVATAR_GRADIENTS.length
  return { backgroundImage: PARENT_AVATAR_GRADIENTS[index] }
}