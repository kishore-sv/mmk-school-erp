import { resolveTutorialPosterUrl, resolveTutorialVideoMediaUrl } from "./tutorial-video-media"

const GOOGLE_DRIVE_FILE_ID = /drive\.google\.com\/file\/d\/([^/]+)/

export type TutorialVideoPlayback =
  | { mode: "html5"; src: string; posterUrl?: string }
  | { mode: "google-drive"; embedUrl: string }

/**
 * Maps configured media sources to a playback mode. Google Drive share links use the preview embed;
 * bucket paths and direct HTTPS URLs use the HTML5 video element.
 */
export function resolveTutorialVideoPlayback(
  mediaSource: string,
  posterSource?: string,
): TutorialVideoPlayback {
  const mediaUrl = resolveTutorialVideoMediaUrl(mediaSource)
  const posterUrl = resolveTutorialPosterUrl(posterSource)

  const fileId = mediaUrl.match(GOOGLE_DRIVE_FILE_ID)?.[1]
  if (fileId) {
    return {
      mode: "google-drive",
      embedUrl: `https://drive.google.com/file/d/${fileId}/preview`,
    }
  }
  return { mode: "html5", src: mediaUrl, posterUrl }
}