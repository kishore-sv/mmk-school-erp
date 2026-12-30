/**
 * Per–help-article media config (School Admin Help center).
 *
 * Set `mediaSource` on an article to show the video block on that article page.
 * Leave `mediaSource` unset (or empty) to hide video UI for that article.
 *
 * `mediaSource` formats:
 * - Object storage: `mmk-erp-dev/help-videos/01-school-profile.mp4` or `help-videos/file.mp4`
 * - Full HTTPS URL (S3, R2, CDN)
 * - Google Drive share link
 * - Static public file: `/help-videos/file.mp4`
 */

export type HelpArticleMediaEntry = {
  mediaSource?: string
  posterSource?: string
  videoTitle?: string
  videoDescription?: string
}

/** Must match CMS article slugs in `server/src/db/help-content/admin-articles.ts`. */
export const ADMIN_HELP_ARTICLE_SLUGS = [
  "admin-intro-mmk-school-admin",
  "admin-dashboard-checklist",
  "admin-navigating-portal",
  "admin-roles-permissions-overview",
  "admin-school-setup-checklist",
  "admin-configure-school-profile",
  "admin-academic-years",
  "admin-shifts-working-days",
  "admin-school-calendar",
  "admin-configure-help-support-contact",
  "admin-classes-sections-subjects",
  "admin-add-student",
  "admin-student-profile",
  "admin-student-promotion",
  "admin-student-enrollment",
  "admin-import-students-excel",
  "admin-student-import-templates",
  "admin-student-import-errors",
  "admin-add-teacher",
  "admin-teacher-departments",
  "admin-import-teachers",
  "admin-parent-directory",
  "admin-parent-portal-access",
  "admin-export-students",
  "admin-export-teachers-parents",
  "admin-admission-applications",
  "admin-admission-enquiries",
  "admin-admission-website",
  "admin-timetable-rooms-periods",
  "admin-timetable-build",
  "admin-student-attendance",
  "admin-teacher-attendance",
  "admin-create-examination",
  "admin-hall-tickets",
  "admin-report-cards",
  "admin-homework-management",
  "admin-fee-structures",
  "admin-fee-collections",
  "admin-transport-routes",
  "admin-announcements",
  "admin-notifications-inbox",
  "admin-report-catalogue",
  "admin-security-settings",
  "admin-admin-directory-rbac",
  "admin-troubleshoot-import-validation",
  "admin-troubleshoot-portal-login",
  "admin-troubleshoot-hall-ticket",
  "admin-troubleshoot-permission-denied",
] as const

export type AdminHelpArticleSlug = (typeof ADMIN_HELP_ARTICLE_SLUGS)[number]

const MEDIA_OVERRIDES: Partial<Record<AdminHelpArticleSlug, HelpArticleMediaEntry>> = {
  "admin-configure-school-profile": {
    mediaSource: "mmk-erp-dev/help-videos/01-school-profile.mp4",
    videoTitle: "School Profile – Video Tutorial",
    videoDescription:
      "Follow this step-by-step video to configure your school's information, branding, logo, banner, principal signature and school seal.",
  },
}

const emptyEntries = Object.fromEntries(
  ADMIN_HELP_ARTICLE_SLUGS.map((slug) => [slug, {} satisfies HelpArticleMediaEntry]),
) as Record<AdminHelpArticleSlug, HelpArticleMediaEntry>

export const HELP_ARTICLE_MEDIA: Record<AdminHelpArticleSlug, HelpArticleMediaEntry> = {
  ...emptyEntries,
  ...MEDIA_OVERRIDES,
}