const ABSOLUTE_HTTP_URL = /^https?:\/\//i
const HELP_VIDEOS_FILE = /help-videos\/([^/?#]+\.mp4)$/i

/** School Admin API path for authenticated storage tutorial video streams. */
export function helpTutorialVideoApiPath(fileName: string): string {
  return `/api/v1/school/help/tutorial-videos/${encodeURIComponent(fileName)}`
}

export function resolveHelpMediaUrl(mediaSource: string): string {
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
    return helpTutorialVideoApiPath(fileMatch[1])
  }

  return trimmed
}

export function resolveHelpPosterUrl(posterSource?: string): string | undefined {
  if (!posterSource?.trim()) {
    return undefined
  }
  return resolveHelpMediaUrl(posterSource)
}