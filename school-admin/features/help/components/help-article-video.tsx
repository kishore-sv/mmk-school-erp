"use client"

import { getHelpArticleMedia } from "../lib/article-media"
import { HelpVideoPlayer } from "./help-video-player"

export function HelpArticleVideo({
  articleSlug,
  articleTitle,
}: {
  articleSlug: string
  articleTitle: string
}) {
  const media = getHelpArticleMedia(articleSlug, articleTitle)
  if (!media) {
    return null
  }

  return (
    <section aria-labelledby={`help-article-video-${articleSlug}`} className="max-w-2xl">
      <h2 id={`help-article-video-${articleSlug}`} className="text-base font-semibold">
        {media.videoTitle}
      </h2>
      {media.videoDescription ? (
        <p className="text-muted-foreground mt-1 text-sm">{media.videoDescription}</p>
      ) : null}
      <HelpVideoPlayer
        className="mt-3"
        mediaSource={media.mediaSource}
        posterSource={media.posterSource}
        title={media.videoTitle}
      />
    </section>
  )
}