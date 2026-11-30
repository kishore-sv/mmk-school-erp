import type { AnnouncementAudience, AnnouncementTargeting } from "./types"

export const AUDIENCE_LABELS: Record<AnnouncementAudience, string> = {
  school_admin: "School admins",
  portal_teacher: "Teachers",
  portal_parent: "Parents",
  portal_student: "Students",
}

export function formatAudienceSummary(targeting: AnnouncementTargeting): string {
  return targeting.audiences.map((a) => AUDIENCE_LABELS[a]).join(", ")
}

export function formatSchoolTargeting(targeting: AnnouncementTargeting): string {
  if (targeting.schoolMode === "all_active") {
    return "All active schools"
  }
  const count = targeting.schoolIds?.length ?? 0
  return count > 0 ? `${count} selected school${count === 1 ? "" : "s"}` : "Selected schools"
}