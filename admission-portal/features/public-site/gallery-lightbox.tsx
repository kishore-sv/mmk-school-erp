"use client"

import { useEffect } from "react"
import { IconChevronLeft, IconChevronRight } from "@tabler/icons-react"

import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog"
import { cn } from "@/lib/utils"

export type GalleryLightboxItem = {
  id: string
  url: string
  alt?: string
  caption?: string
}

type Props = {
  items: GalleryLightboxItem[]
  activeId: string | null
  onActiveIdChange: (id: string | null) => void
}

export function GalleryLightbox({ items, activeId, onActiveIdChange }: Props) {
  const index = activeId ? items.findIndex((item) => item.id === activeId) : -1
  const active = index >= 0 ? items[index] : null
  const open = Boolean(active)

  useEffect(() => {
    if (!open) {
      return
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "ArrowLeft" && index > 0) {
        event.preventDefault()
        onActiveIdChange(items[index - 1]!.id)
      }
      if (event.key === "ArrowRight" && index >= 0 && index < items.length - 1) {
        event.preventDefault()
        onActiveIdChange(items[index + 1]!.id)
      }
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [index, items, onActiveIdChange, open])

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onActiveIdChange(null)}>
      <DialogContent
        showCloseButton
        className={cn(
          "fixed inset-0 top-0 left-0 flex h-svh w-svw max-h-none max-w-none translate-x-0 translate-y-0 flex-col items-center justify-center gap-0 rounded-none border-0 bg-black/95 p-4 ring-0 sm:max-w-none",
          "[&_[data-slot=dialog-close]]:text-white [&_[data-slot=dialog-close]]:hover:bg-white/10",
        )}
      >
        <DialogTitle className="sr-only">{active?.caption?.trim() || "Gallery image"}</DialogTitle>
        {active ? (
          <>
            {items.length > 1 ? (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="absolute top-1/2 left-2 z-10 text-white hover:bg-white/10 disabled:pointer-events-none disabled:opacity-30 sm:left-4"
                disabled={index <= 0}
                onClick={() => onActiveIdChange(items[index - 1]!.id)}
              >
                <IconChevronLeft className="size-6" />
                <span className="sr-only">Previous image</span>
              </Button>
            ) : null}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={active.url}
              alt={active.alt || active.caption || "Gallery image"}
              className="max-h-[calc(100svh-5rem)] w-auto max-w-full object-contain"
              decoding="async"
            />
            {active.caption?.trim() ? (
              <p className="mt-3 max-w-3xl text-center text-sm text-white/85">{active.caption}</p>
            ) : null}
            {items.length > 1 ? (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="absolute top-1/2 right-2 z-10 text-white hover:bg-white/10 disabled:pointer-events-none disabled:opacity-30 sm:right-4"
                disabled={index >= items.length - 1}
                onClick={() => onActiveIdChange(items[index + 1]!.id)}
              >
                <IconChevronRight className="size-6" />
                <span className="sr-only">Next image</span>
              </Button>
            ) : null}
          </>
        ) : null}
      </DialogContent>
    </Dialog>
  )
}