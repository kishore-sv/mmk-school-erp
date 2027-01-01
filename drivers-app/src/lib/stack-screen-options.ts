export const stackFade = { animation: "fade" as const }

export const portalScreenBackground = "#ffffff"

export const portalStackScreenOptions = {
  headerShown: false,
  contentStyle: { flex: 1, backgroundColor: portalScreenBackground },
} as const

export const portalTabScreenOptions = {
  headerShown: false,
  sceneStyle: { flex: 1, backgroundColor: portalScreenBackground },
  safeAreaInsets: { top: 0, left: 0, right: 0, bottom: 0 },
  animation: "shift" as const,
} as const