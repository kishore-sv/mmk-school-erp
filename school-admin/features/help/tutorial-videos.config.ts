/**
 * Help tutorial video registry — edit this file to link videos to help articles.
 *
 * `mediaSource` formats:
 * - Object storage path: `mmk-erp-dev/help-videos/01-school-profile.mp4` (streams via authenticated `/api/v1/help/tutorial-videos/:file` locally)
 * - Object key only: `help-videos/01-school-profile.mp4`
 * - Full HTTPS URL: S3, R2, CloudFront, or any direct MP4 URL for HTML5 playback
 * - Google Drive share/view link: embedded via Drive preview iframe
 * - Static file in `public/`: `/help-videos/01-school-profile.mp4`
 *
 * `articleSlug` must match a published School Admin help article slug from the CMS seed.
 */

export type TutorialVideoConfigEntry = {
  id: string
  title: string
  description: string
  /** Help article slug (e.g. admin-configure-school-profile). */
  articleSlug: string
  /** Optional category slug for documentation; used when validating new entries. */
  categorySlug?: string
  mediaSource: string
  posterSource?: string
  order: number
  published: boolean
}

export const TUTORIAL_VIDEO_CONFIG: TutorialVideoConfigEntry[] = [
  {
    id: "school-profile",
    title: "School Profile – Video Tutorial",
    description:
      "Follow this step-by-step video to configure your school's information, branding, logo, banner, principal signature and school seal.",
    articleSlug: "admin-configure-school-profile",
    categorySlug: "admin-school-setup",
    mediaSource: "mmk-erp-dev/help-videos/01-school-profile.mp4",
    order: 1,
    published: true,
  },
]