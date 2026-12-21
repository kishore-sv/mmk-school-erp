/**
 * Operational modules that need read-only academic year / class / subject lists for filters
 * without granting full School Setup or Academic Management write access.
 */
const YEAR_AND_CLASS_SCOPED_MODULES = [
  "fee.collections",
  "fee.structures",
  "attendance.students",
  "attendance.teachers",
  "examination.examinations",
  "examination.timetable_hall_tickets",
  "examination.report_cards",
  "learning.homework",
  "timetable.schedule",
  "timetable.rooms",
  "student.directory",
  "student.promotion",
  "student.enrollment",
  "transport.routes",
  "admission.applications",
  "admission.enquiries",
] as const

export const ACADEMIC_YEAR_READ_ALSO_GRANTED_BY: readonly string[] = YEAR_AND_CLASS_SCOPED_MODULES

export const CLASS_SECTION_READ_ALSO_GRANTED_BY: readonly string[] = YEAR_AND_CLASS_SCOPED_MODULES

export const SUBJECT_READ_ALSO_GRANTED_BY: readonly string[] = [
  ...YEAR_AND_CLASS_SCOPED_MODULES,
  "academic.subjects",
]