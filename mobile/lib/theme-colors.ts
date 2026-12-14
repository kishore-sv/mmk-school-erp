/** Matches `tailwind.config.js` — use for inline styles (e.g. Modal) where NativeWind may not apply */
export const PRIMARY_COLOR = "#1447e6"

export const APP_THEME = {
  background: "#ffffff",
  foreground: "#0a0a0a",
  primary: PRIMARY_COLOR,
  primaryForeground: "#ffffff",
  primaryMuted: "#eef2ff",
  muted: "#f5f5f5",
  mutedForeground: "#737373",
  border: "#e5e7eb",
  destructive: "#ef4444",
  overlay: "rgba(0, 0, 0, 0.55)",
} as const