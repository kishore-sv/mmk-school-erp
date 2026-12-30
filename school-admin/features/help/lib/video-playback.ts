import { resolveHelpMediaUrl, resolveHelpPosterUrl } from "./resolve-media-url"

const GOOGLE_DRIVE_FILE_ID = /drive\.google\.com\/file\/d\/([^/]+)/

export type HelpVideoPlayback =
  | { mode: "html5"; src: string; posterUrl?: string }
  | { mode: "google-drive"; embedUrl: string }

export function resolveHelpVideoPlayback(
  mediaSource: string,
  posterSource?: string,
): HelpVideoPlayback {
  const mediaUrl = resolveHelpMediaUrl(mediaSource)
  const posterUrl = resolveHelpPosterUrl(posterSource)

  const fileId = mediaUrl.match(GOOGLE_DRIVE_FILE_ID)?.[1]
  if (fileId) {
    return {
      mode: "google-drive",
      embedUrl: `https://drive.google.com/file/d/${fileId}/preview`,
    }
  }
  return { mode: "html5", src: mediaUrl, posterUrl }
}