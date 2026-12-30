"use client"

import { TutorialVideoPlayer } from "./tutorial-video-player"
import { getPublishedTutorialVideosForArticle } from "./tutorial-videos"

export function HelpArticleTutorialVideos({ articleSlug }: { articleSlug: string }) {
  const videos = getPublishedTutorialVideosForArticle(articleSlug)

  if (videos.length === 0) {
    return null
  }

  return (
    <div className="flex flex-col gap-6">
      {videos.map((video) => (
        <section key={video.id} aria-labelledby={`help-tutorial-video-${video.id}-title`} className="max-w-2xl">
          <h2 id={`help-tutorial-video-${video.id}-title`} className="text-base font-semibold">
            {video.title}
          </h2>
          <p className="text-muted-foreground mt-1 text-sm">{video.description}</p>
          <TutorialVideoPlayer
            className="mt-3"
            videoUrl={video.videoUrl}
            posterUrl={video.posterUrl}
            title={video.title}
          />
        </section>
      ))}
    </div>
  )
}