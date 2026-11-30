import type { PortalRole } from "../types/portal"

export const PORTAL_HELP_INTRO: Record<PortalRole, string> = {
  parent: "Guides for the parent app. Only parent help articles will be listed here.",
  student: "Guides for the student app. Only student help articles will be listed here.",
  teacher: "Guides for the teacher app. Only teacher help articles will be listed here.",
}

export const PORTAL_HELP_EMPTY: Record<PortalRole, { title: string; description: string }> = {
  teacher: {
    title: "Teacher help centre coming soon",
    description:
      "Guides for attendance, diary, marks, communication, and the rest of the teacher portal will appear here-only for staff accounts like yours.",
  },
  student: {
    title: "Student help centre coming soon",
    description:
      "Walkthroughs for timetable, homework, exams, and other student portal features will appear here-tailored to students, not parents or staff.",
  },
  parent: {
    title: "Parent help centre coming soon",
    description:
      "Guides for fees, leave, child profiles, and parent portal features will appear here-only for guardian accounts like yours.",
  },
}