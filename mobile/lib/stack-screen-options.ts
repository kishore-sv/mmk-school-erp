/** Shared stack presentation for settings hub destinations and similar pushes. */
export const stackFade = { animation: "fade" as const }

export const portalScreenBackground = "#ffffff"

/** Full-height stack scenes. Safe area: headers / auth / tab bar (not the root stack). */
export const portalStackScreenOptions = {
  headerShown: false,
  contentStyle: { flex: 1, backgroundColor: portalScreenBackground },
} as const

export const portalTabScreenOptions = {
  headerShown: false,
  sceneStyle: { flex: 1, backgroundColor: portalScreenBackground },
  safeAreaInsets: { top: 0, left: 0, right: 0, bottom: 0 },
} as const