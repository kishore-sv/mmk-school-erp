import type { ResolvedSchool } from "../../../middleware/tenant-host"
import { formatTime12h } from "../../../lib/time-12h"
import {
  createNotificationsTransactional,
  type CreatedRecipientRecord,
} from "../../realtime/notifications/notification-create.service"
import { formatSchoolDateDisplay } from "../../realtime/notifications/format-school-datetime"
import type { NotificationTypeKey } from "../../realtime/notifications/notification-registry"
import { scheduleDeliverNotificationsAfterCreate } from "../../realtime/notifications/deliver-after-create.service"
import type { ScheduleEntry, PeriodInfo } from "../timetable/schedule-context"
import { classLabel } from "../timetable/schedule-context"
import { resolveTimetableChangeRecipients } from "./recipient-resolution.service"

export type TimetableEntrySnapshot = {
  id: string
  academicYearId: string
  sectionId: string
  subjectId: string
  teacherId: string
  periodId: string
  subjectName: string
  teacherName: string
  gradeName: string
  sectionName: string
  periodLabel: string
  periodStart: string
  periodEnd: string
}

/** Persisted timetable columns that affect scheduling notifications (ignores notes/revision/timestamps). */
export function timetablePersistedEntryMeaningfullyChanged(
  before: {
    sectionId: string
    subjectId: string
    teacherId: string
    periodId: string
    dayOfWeek: number
    effectiveFrom: string | null
    effectiveUntil: string | null
  },
  after: {
    sectionId: string
    subjectId: string
    teacherId: string
    periodId: string
    dayOfWeek: number
    effectiveFrom: string | null
    effectiveUntil: string | null
  },
): boolean {
  return (
    before.sectionId !== after.sectionId ||
    before.subjectId !== after.subjectId ||
    before.teacherId !== after.teacherId ||
    before.periodId !== after.periodId ||
    before.dayOfWeek !== after.dayOfWeek ||
    before.effectiveFrom !== after.effectiveFrom ||
    before.effectiveUntil !== after.effectiveUntil
  )
}

export function entrySnapshotFromSchedule(entry: ScheduleEntry): TimetableEntrySnapshot {
  return {
    id: entry.id,
    academicYearId: entry.academicYearId,
    sectionId: entry.sectionId,
    subjectId: entry.subjectId,
    teacherId: entry.teacherId,
    periodId: entry.periodId,
    subjectName: entry.subjectName,
    teacherName: entry.teacherName,
    gradeName: entry.gradeName,
    sectionName: entry.sectionName,
    periodLabel: entry.periodLabel,
    periodStart: entry.periodStart,
    periodEnd: entry.periodEnd,
  }
}

function periodTimeRange(period: Pick<PeriodInfo, "startTime" | "endTime"> | TimetableEntrySnapshot): string {
  const start = "periodStart" in period ? period.periodStart : period.startTime
  const end = "periodEnd" in period ? period.periodEnd : period.endTime
  return `${formatTime12h(start)}`
}

function classSectionLabel(snapshot: TimetableEntrySnapshot): string {
  return classLabel(snapshot.gradeName, snapshot.sectionName)
}

export type TimetableChangeKind =
  | "cancelled"
  | "rescheduled"
  | "teacher_changed"
  | "subject_changed"
  | "updated"

export function classifyTimetableEntryChange(
  before: TimetableEntrySnapshot,
  after: TimetableEntrySnapshot,
): TimetableChangeKind | null {
  if (
    before.sectionId === after.sectionId &&
    before.subjectId === after.subjectId &&
    before.teacherId === after.teacherId &&
    before.periodId === after.periodId
  ) {
    return null
  }
  const teacherOnly =
    before.teacherId !== after.teacherId &&
    before.subjectId === after.subjectId &&
    before.periodId === after.periodId &&
    before.sectionId === after.sectionId
  if (teacherOnly) {
    return "teacher_changed"
  }
  const subjectOnly =
    before.subjectId !== after.subjectId &&
    before.teacherId === after.teacherId &&
    before.periodId === after.periodId &&
    before.sectionId === after.sectionId
  if (subjectOnly) {
    return "subject_changed"
  }
  const scheduleChanged =
    before.periodId !== after.periodId ||
    before.periodStart !== after.periodStart ||
    before.periodEnd !== after.periodEnd ||
    before.sectionId !== after.sectionId
  if (scheduleChanged) {
    return "rescheduled"
  }
  return "updated"
}

export function buildRescheduleMessage(input: {
  snapshot: TimetableEntrySnapshot
  occurrenceDate: string
  previousTime: string
  previousDate?: string
  newTime: string
  newDate: string
  previousClassSection?: string
  newClassSection?: string
}): string {
  const subject = input.snapshot.subjectName
  const classSection = input.newClassSection ?? classSectionLabel(input.snapshot)
  const dateLabel = formatSchoolDateDisplay(input.occurrenceDate)
  if (input.previousDate && input.previousDate !== input.newDate) {
    const fromDate = formatSchoolDateDisplay(input.previousDate)
    const toDate = formatSchoolDateDisplay(input.newDate)
    return `${subject} for ${classSection} has been moved from ${input.previousTime} on ${fromDate} to ${input.newTime} on ${toDate}.`
  }
  if (input.previousClassSection && input.previousClassSection !== classSection) {
    return `${subject} has been moved from ${input.previousClassSection} at ${input.previousTime} to ${classSection} at ${input.newTime} on ${dateLabel}.`
  }
  return `${subject} for ${classSection} has been moved from ${input.previousTime} to ${input.newTime} on ${dateLabel}.`
}

export function buildTeacherChangeMessage(input: {
  snapshot: TimetableEntrySnapshot
  occurrenceDate: string
  previousTeacherName: string
  newTeacherName: string
}): string {
  const time = periodTimeRange(input.snapshot)
  return `The teacher for ${input.snapshot.subjectName} in ${classSectionLabel(input.snapshot)} has changed from ${input.previousTeacherName} to ${input.newTeacherName} on ${formatSchoolDateDisplay(input.occurrenceDate)} at ${time}.`
}

export function buildSubjectChangeMessage(input: {
  snapshot: TimetableEntrySnapshot
  occurrenceDate: string
  previousSubjectName: string
  newSubjectName: string
}): string {
  const time = periodTimeRange(input.snapshot)
  return `The ${time} period for ${classSectionLabel(input.snapshot)} has been changed from ${input.previousSubjectName} to ${input.newSubjectName} on ${formatSchoolDateDisplay(input.occurrenceDate)}.`
}

export function buildPeriodUpdatedMessage(input: {
  snapshot: TimetableEntrySnapshot
  occurrenceDate: string
  details: string
}): string {
  const time = periodTimeRange(input.snapshot)
  return `${input.details} (${classSectionLabel(input.snapshot)} · ${formatSchoolDateDisplay(input.occurrenceDate)} · ${time}).`
}

export async function emitTimetableNotification(input: {
  school: ResolvedSchool
  type: NotificationTypeKey
  title?: string
  description: string
  academicYearId: string
  occurrenceDate: string
  sectionIds: string[]
  teacherStaffProfileIds: string[]
  idempotencyKey: string
  sourceEntityId: string
  executor?: Parameters<typeof createNotificationsTransactional>[1]
}): Promise<CreatedRecipientRecord[]> {
  const recipients = await resolveTimetableChangeRecipients({
    schoolId: input.school.id,
    academicYearId: input.academicYearId,
    sectionIds: input.sectionIds,
    teacherStaffProfileIds: input.teacherStaffProfileIds,
    executor: input.executor,
  })
  if (recipients.length === 0) {
    return []
  }

  const variables: Record<string, string> = {
    description: input.description,
    academicYearId: input.academicYearId,
    occurrenceDate: formatSchoolDateDisplay(input.occurrenceDate),
    date: input.occurrenceDate,
  }
  if (input.title) {
    variables.title = input.title
  }

  const created = await createNotificationsTransactional(
    {
      type: input.type,
      variables,
      recipients,
      schoolId: input.school.id,
      tenantId: input.school.tenantId,
      actionParams: {
        academicYearId: input.academicYearId,
        date: input.occurrenceDate,
      },
      sourceModule: "timetable",
      sourceEntityId: input.sourceEntityId,
      idempotencyKey: input.idempotencyKey,
    },
    input.executor,
  )

  return created.idempotent ? [] : created.recipients
}

export async function notifyTimetablePeriodCancelled(input: {
  school: ResolvedSchool
  snapshot: TimetableEntrySnapshot
  occurrenceDate: string
  idempotencyKey: string
  sourceEntityId: string
  executor?: Parameters<typeof createNotificationsTransactional>[1]
}): Promise<CreatedRecipientRecord[]> {
  const time = periodTimeRange(input.snapshot)
  const description = `${input.snapshot.subjectName} period for ${classSectionLabel(input.snapshot)} on ${formatSchoolDateDisplay(input.occurrenceDate)} at ${time} has been cancelled.`
  return emitTimetableNotification({
    school: input.school,
    type: "TIMETABLE_PERIOD_CANCELLED",
    description,
    academicYearId: input.snapshot.academicYearId,
    occurrenceDate: input.occurrenceDate,
    sectionIds: [input.snapshot.sectionId],
    teacherStaffProfileIds: [input.snapshot.teacherId],
    idempotencyKey: input.idempotencyKey,
    sourceEntityId: input.sourceEntityId,
    executor: input.executor,
  })
}

export async function notifyTimetableRescheduled(input: {
  school: ResolvedSchool
  snapshot: TimetableEntrySnapshot
  occurrenceDate: string
  previousTime: string
  previousDate?: string
  newTime: string
  newDate: string
  previousSectionId?: string
  previousTeacherId?: string
  idempotencyKey: string
  sourceEntityId: string
  executor?: Parameters<typeof createNotificationsTransactional>[1]
}): Promise<CreatedRecipientRecord[]> {
  const sectionIds = [input.snapshot.sectionId]
  const teacherIds = new Set<string>([input.snapshot.teacherId])
  if (input.previousSectionId && !sectionIds.includes(input.previousSectionId)) {
    sectionIds.push(input.previousSectionId)
  }
  if (input.previousTeacherId) {
    teacherIds.add(input.previousTeacherId)
  }
  const description = buildRescheduleMessage({
    snapshot: input.snapshot,
    occurrenceDate: input.occurrenceDate,
    previousTime: input.previousTime,
    previousDate: input.previousDate,
    newTime: input.newTime,
    newDate: input.newDate,
  })
  return emitTimetableNotification({
    school: input.school,
    type: "TIMETABLE_PERIOD_RESCHEDULED",
    description,
    academicYearId: input.snapshot.academicYearId,
    occurrenceDate: input.newDate,
    sectionIds,
    teacherStaffProfileIds: [...teacherIds],
    idempotencyKey: input.idempotencyKey,
    sourceEntityId: input.sourceEntityId,
    executor: input.executor,
  })
}

export function scheduleTimetableNotificationDelivery(records: CreatedRecipientRecord[]): void {
  scheduleDeliverNotificationsAfterCreate(records)
}

export async function dispatchTimetableEntryChange(input: {
  school: ResolvedSchool
  before: TimetableEntrySnapshot
  after: TimetableEntrySnapshot
  occurrenceDate: string
  idempotencySuffix: string
  executor?: Parameters<typeof createNotificationsTransactional>[1]
}): Promise<CreatedRecipientRecord[]> {
  const kind = classifyTimetableEntryChange(input.before, input.after)
  if (!kind) {
    return []
  }

  const sectionIds = [...new Set([input.before.sectionId, input.after.sectionId])]
  const teacherIds = [...new Set([input.before.teacherId, input.after.teacherId])]
  const baseKey = `timetable:${input.idempotencySuffix}:${input.occurrenceDate}:${input.after.id}`

  if (kind === "teacher_changed") {
    const description = buildTeacherChangeMessage({
      snapshot: input.after,
      occurrenceDate: input.occurrenceDate,
      previousTeacherName: input.before.teacherName,
      newTeacherName: input.after.teacherName,
    })
    return emitTimetableNotification({
      school: input.school,
      type: "TIMETABLE_TEACHER_CHANGED",
      description,
      academicYearId: input.after.academicYearId,
      occurrenceDate: input.occurrenceDate,
      sectionIds,
      teacherStaffProfileIds: teacherIds,
      idempotencyKey: `${baseKey}:teacher`,
      sourceEntityId: input.after.id,
      executor: input.executor,
    })
  }

  if (kind === "subject_changed") {
    const description = buildSubjectChangeMessage({
      snapshot: input.after,
      occurrenceDate: input.occurrenceDate,
      previousSubjectName: input.before.subjectName,
      newSubjectName: input.after.subjectName,
    })
    return emitTimetableNotification({
      school: input.school,
      type: "TIMETABLE_SUBJECT_CHANGED",
      description,
      academicYearId: input.after.academicYearId,
      occurrenceDate: input.occurrenceDate,
      sectionIds,
      teacherStaffProfileIds: teacherIds,
      idempotencyKey: `${baseKey}:subject`,
      sourceEntityId: input.after.id,
      executor: input.executor,
    })
  }

  if (kind === "rescheduled") {
    const description = buildRescheduleMessage({
      snapshot: input.after,
      occurrenceDate: input.occurrenceDate,
      previousTime: periodTimeRange(input.before),
      newTime: periodTimeRange(input.after),
      newDate: input.occurrenceDate,
      previousClassSection: classSectionLabel(input.before),
      newClassSection: classSectionLabel(input.after),
    })
    return emitTimetableNotification({
      school: input.school,
      type: "TIMETABLE_PERIOD_RESCHEDULED",
      description,
      academicYearId: input.after.academicYearId,
      occurrenceDate: input.occurrenceDate,
      sectionIds,
      teacherStaffProfileIds: teacherIds,
      idempotencyKey: `${baseKey}:reschedule`,
      sourceEntityId: input.after.id,
      executor: input.executor,
    })
  }

  const details = [
    input.before.subjectName !== input.after.subjectName ? "subject updated" : null,
    input.before.teacherName !== input.after.teacherName ? "teacher updated" : null,
    input.before.periodId !== input.after.periodId ? "period updated" : null,
    input.before.sectionId !== input.after.sectionId ? "class assignment updated" : null,
  ]
    .filter(Boolean)
    .join(", ")
  const description = buildPeriodUpdatedMessage({
    snapshot: input.after,
    occurrenceDate: input.occurrenceDate,
    details: details || "Timetable period updated",
  })
  return emitTimetableNotification({
    school: input.school,
    type: "TIMETABLE_PERIOD_UPDATED",
    description,
    academicYearId: input.after.academicYearId,
    occurrenceDate: input.occurrenceDate,
    sectionIds,
    teacherStaffProfileIds: teacherIds,
    idempotencyKey: `${baseKey}:updated`,
    sourceEntityId: input.after.id,
    executor: input.executor,
  })
}