"use client"

import { useEffect, type RefObject } from "react"

/** Close a floating panel when the user clicks outside or presses Escape. */
export function useCloseOnOutsideClick(
  containerRef: RefObject<HTMLElement | null>,
  open: boolean,
  onClose: () => void,
  extraRefs: RefObject<HTMLElement | null>[] = [],
) {
  useEffect(() => {
    if (!open) {
      return
    }
    const containsTarget = (target: Node) => {
      if (containerRef.current?.contains(target)) {
        return true
      }
      return extraRefs.some((ref) => ref.current?.contains(target))
    }
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target
      if (!(target instanceof Node) || containsTarget(target)) {
        return
      }
      onClose()
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose()
      }
    }
    document.addEventListener("pointerdown", onPointerDown, true)
    document.addEventListener("keydown", onKeyDown)
    return () => {
      document.removeEventListener("pointerdown", onPointerDown, true)
      document.removeEventListener("keydown", onKeyDown)
    }
  }, [open, onClose, containerRef, extraRefs])
}