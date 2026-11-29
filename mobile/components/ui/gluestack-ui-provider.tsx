import type { ReactNode } from "react"
import { Fragment } from "react"

/** Stub provider — no @gluestack-ui Overlay/Toast (no top-level Appearance/Dimensions). */
type GluestackUIProviderProps = {
  children: ReactNode
}

export function GluestackUIProvider({ children }: GluestackUIProviderProps) {
  return <Fragment>{children}</Fragment>
}
