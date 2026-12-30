const ABSOLUTE_HTTP_URL = /^https?:\/\//i
const HELP_VIDEOS_FILE = /help-videos\/([^/?#]+\.mp4)$/i

/**
 * Turns a configured `mediaSource` into a URL the player can load (before Drive embed handling).
 */
export function resolveTutorialVideoMediaUrl(mediaSource: string): string {
  const trimmed = mediaSource.trim()
  if (!trimmed) {
    return trimmed
  }
  if (ABSOLUTE_HTTP_URL.test(trimmed)) {
    return trimmed
  }
  if (trimmed.startsWith("/")) {
    return trimmed
  }

  const fileMatch = trimmed.match(HELP_VIDEOS_FILE)
  if (fileMatch?.[1]) {
    return `/api/v1/help/tutorial-videos/${encodeURIComponent(fileMatch[1])}`
  }

  return trimmed
}

export function resolveTutorialPosterUrl(posterSource?: string): string | undefined {
  if (!posterSource?.trim()) {
    return undefined
  }
  return resolveTutorialVideoMediaUrl(posterSource)
}