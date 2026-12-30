import { TUTORIAL_VIDEO_CONFIG } from "./tutorial-videos.config"

export type TutorialVideo = {
  id: string
  title: string
  description: string
  articleSlug: string
  categorySlug?: string
  videoUrl: string
  posterUrl?: string
  order: number
  published: boolean
}

function toTutorialVideo(
  entry: (typeof TUTORIAL_VIDEO_CONFIG)[number],
): TutorialVideo {
  const { mediaSource, posterSource, ...rest } = entry
  return {
    ...rest,
    videoUrl: mediaSource,
    posterUrl: posterSource,
  }
}

/** Published tutorial videos attached to a specific help article slug. */
export function getPublishedTutorialVideosForArticle(articleSlug: string): TutorialVideo[] {
  return TUTORIAL_VIDEO_CONFIG.filter((video) => video.published && video.articleSlug === articleSlug)
    .sort((a, b) => a.order - b.order)
    .map(toTutorialVideo)
}