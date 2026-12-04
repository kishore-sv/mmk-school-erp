"use client"

import { useLayoutEffect, useState, type CSSProperties, type RefObject } from "react"

/** Fixed coordinates for a panel anchored below `anchorRef` (viewport / scroll safe). */
export function useFloatingAnchorPosition(
  open: boolean,
  anchorRef: RefObject<HTMLElement | null>,
  gapPx = 8,
): CSSProperties | null {
  const [style, setStyle] = useState<CSSProperties | null>(null)

  useLayoutEffect(() => {
    if (!open) {
      setStyle(null)
      return
    }
    const update = () => {
      const anchor = anchorRef.current
      if (!anchor) {
        return
      }
      const rect = anchor.getBoundingClientRect()
      setStyle({
        top: rect.bottom + gapPx,
        right: Math.max(8, window.innerWidth - rect.right),
      })
    }
    update()
    window.addEventListener("resize", update)
    window.addEventListener("scroll", update, true)
    return () => {
      window.removeEventListener("resize", update)
      window.removeEventListener("scroll", update, true)
    }
  }, [open, anchorRef, gapPx])

  return open ? style : null
}