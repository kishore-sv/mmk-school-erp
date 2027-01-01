/** Matches `tailwind.config.js` — use for ActivityIndicator and inline styles */
export const PRIMARY_COLOR = "#1447e6"

/** Android ripple tints derived from primary */
export const PRIMARY_RIPPLE = "rgba(20, 71, 230, 0.18)"
export const PRIMARY_RIPPLE_LIGHT = "rgba(20, 71, 230, 0.14)"

export const APP_THEME = {
  background: "#ffffff",
  foreground: "#0a0a0a",
  primary: PRIMARY_COLOR,
  primaryForeground: "#ffffff",
  muted: "#f5f5f5",
  mutedForeground: "#737373",
  border: "#e5e7eb",
  destructive: "#ef4444",
  overlay: "rgba(0, 0, 0, 0.55)",
} as const