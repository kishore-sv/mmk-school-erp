import {
  HELP_ARTICLE_MEDIA,
  type AdminHelpArticleSlug,
  type HelpArticleMediaEntry,
} from "../config/article-media.config"

export type ResolvedHelpArticleMedia = {
  mediaSource: string
  posterSource?: string
  videoTitle: string
  videoDescription?: string
}

function hasMedia(entry: HelpArticleMediaEntry | undefined): entry is HelpArticleMediaEntry & {
  mediaSource: string
} {
  return Boolean(entry?.mediaSource?.trim())
}

/** Returns video UI props when `mediaSource` is configured; otherwise `null` (no video block). */
export function getHelpArticleMedia(
  articleSlug: string,
  articleTitle: string,
): ResolvedHelpArticleMedia | null {
  const entry = HELP_ARTICLE_MEDIA[articleSlug as AdminHelpArticleSlug]
  if (!hasMedia(entry)) {
    return null
  }
  return {
    mediaSource: entry.mediaSource.trim(),
    posterSource: entry.posterSource?.trim() || undefined,
    videoTitle: entry.videoTitle?.trim() || `${articleTitle} – Video Tutorial`,
    videoDescription: entry.videoDescription?.trim() || undefined,
  }
}