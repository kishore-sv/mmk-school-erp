"use client"

import { useCallback, useMemo, useState } from "react"

import { cn } from "@/lib/utils"

import { resolveHelpVideoPlayback } from "../lib/video-playback"

type HelpVideoPlayerProps = {
  mediaSource: string
  posterSource?: string
  title: string
  className?: string
}

export function HelpVideoPlayer({ mediaSource, posterSource, title, className }: HelpVideoPlayerProps) {
  const playback = useMemo(
    () => resolveHelpVideoPlayback(mediaSource, posterSource),
    [mediaSource, posterSource],
  )
  const [status, setStatus] = useState<"idle" | "loading" | "ready" | "error">("idle")

  const onLoadStart = useCallback(() => {
    setStatus((prev) => (prev === "ready" ? prev : "loading"))
  }, [])

  const onLoadedMetadata = useCallback(() => {
    setStatus("ready")
  }, [])

  const onError = useCallback(() => {
    setStatus("error")
  }, [])

  const onEmbedLoad = useCallback(() => {
    setStatus("ready")
  }, [])

  const showLoadingOverlay = status === "idle" || status === "loading"

  return (
    <div className={cn("relative w-full overflow-hidden rounded-lg border bg-muted", className)}>
      <div className="aspect-video w-full">
        {playback.mode === "google-drive" ? (
          <iframe
            src={playback.embedUrl}
            title={title}
            className="size-full border-0 bg-black"
            allow="autoplay; fullscreen"
            allowFullScreen
            loading="lazy"
            onLoad={onEmbedLoad}
            onError={onError}
          />
        ) : (
          <video
            className="size-full bg-black object-contain"
            src={playback.src}
            poster={playback.posterUrl}
            controls
            preload="metadata"
            playsInline
            aria-label={title}
            onLoadStart={onLoadStart}
            onLoadedMetadata={onLoadedMetadata}
            onError={onError}
          >
            Your browser does not support embedded video playback.
          </video>
        )}
      </div>
      {showLoadingOverlay ? (
        <div
          className="pointer-events-none absolute inset-0 flex items-center justify-center bg-muted/80"
          aria-live="polite"
          aria-busy="true"
        >
          <p className="text-muted-foreground text-sm">Loading video…</p>
        </div>
      ) : null}
      {status === "error" ? (
        <div
          className="absolute inset-0 flex items-center justify-center bg-muted px-4 text-center"
          role="alert"
        >
          <p className="text-muted-foreground text-sm">
            This tutorial video could not be loaded. Try again later or contact MMK Support.
          </p>
        </div>
      ) : null}
    </div>
  )
}