import { and, asc, desc, eq, isNull } from "drizzle-orm"

import { getDb } from "../../../db"
import {
  schoolAdminAuditLogs,
  schoolRooms,
  timetableEntries,
  timetableOverrides,
  timetablePeriodClosures,
  timetablePeriods,
} from "../../../db/schema"
import { addDays, dayOfWeek, eachDate, SCHOOL_TIMEZONE, timesOverlap, todayInSchoolTimezone, weekdayName } from "../../../lib/school-dates"
import { formatTime12h } from "../../../lib/time-12h"
import type { CreatedRecipientRecord } from "../../realtime/notifications/notification-create.service"
import type { ResolvedSchool } from "../../../middleware/tenant-host"
import { ApiError } from "../../platform/errors"
import { insertSchoolAudit } from "../audit"
import {
  assertSchedulingRefs,
  contextFor,
  isPatternPlacement,
  periodOrThrow,
  placementFor,
  requireYear,
  resolveSchedule,
  throwConflicts,
  type Meta,
} from "./timetable.bell"
import {
  dispatchTimetableEntryChange,
  entrySnapshotFromSchedule,
  notifyTimetablePeriodCancelled,
  notifyTimetableRescheduled,
  scheduleTimetableNotificationDelivery,
  timetablePersistedEntryMeaningfullyChanged,
} from "../academic-notifications/timetable-notifications.service"
import type { EntryWriteInput, MoveInput, SuspendEntryInput } from "./timetable.schemas"
import {
  classLabel,
  findConflicts,
  isRecurringEntry,
  placementsOnDate,
  publicPeriod,
  weeklySeriesConflicts,
  type PeriodInfo,
  type Placement,
  type ScheduleContext,
} from "./schedule-context"

function assertTimes(start: string, end: string) {
  if (start >= end) {
    throw new ApiError(400, "VALIDATION_ERROR", "End time must be after start time.")
  }
}

function assertNoPeriodOverlap(periods: PeriodInfo[], candidate: { id?: string; startTime: string; endTime: string }) {
  for (const period of periods) {
    if (period.status === "archived" || period.id === candidate.id) {
      continue
    }
    if (timesOverlap(candidate.startTime, candidate.endTime, period.startTime, period.endTime)) {
      throw new ApiError(400, "VALIDATION_ERROR", `That time overlaps ${period.label}.`)
    }
  }
}

async function loadEntry(schoolId: string, id: string) {
  const [row] = await getDb()
    .select()
    .from(timetableEntries)
    .where(and(eq(timetableEntries.schoolId, schoolId), eq(timetableEntries.id, id)))
    .limit(1)
  if (!row || row.status !== "active") {
    throw new ApiError(404, "NOT_FOUND", "The timetable entry was not found.")
  }
  return row
}

function assertRevision(current: number, expected: number) {
  if (current !== expected) {
    throw new ApiError(409, "STALE_REVISION", "This class was changed by someone else. Reload the timetable and try again.")
  }
}

function publicEntry(row: typeof timetableEntries.$inferSelect) {
  return {
    id: row.id,
    academicYearId: row.academicYearId,
    sectionId: row.sectionId,
    subjectId: row.subjectId,
    teacherId: row.teacherId,
    roomId: row.roomId,
    periodId: row.periodId,
    dayOfWeek: row.dayOfWeek,
    notes: row.notes,
    effectiveFrom: row.effectiveFrom,
    effectiveUntil: row.effectiveUntil,
    status: row.status,
    revision: row.revision,
  }
}

export async function listPeriods(school: ResolvedSchool, academicYearId: string) {
  await requireYear(school.id, academicYearId)
  const ctx = await contextFor(school.id, academicYearId)
  return ctx.periods.filter((row) => row.status !== "archived").map(publicPeriod)
}

export async function createPeriod(
  school: ResolvedSchool,
  actorId: string,
  input: { academicYearId: string; label: string; startTime: string; endTime: string; periodType: PeriodInfo["periodType"] },
  meta: Meta,
) {
  assertTimes(input.startTime, input.endTime)
  const ctx = await contextFor(school.id, input.academicYearId)
  assertNoPeriodOverlap(ctx.periods, input)
  const teaching = ctx.periods.filter((row) => row.periodType === "teaching" && row.status !== "archived")
  const nextNumber = input.periodType === "teaching" ? Math.max(0, ...teaching.map((row) => row.periodNumber ?? 0)) + 1 : null
  const sortOrder = ctx.periods.filter((row) => row.status !== "archived").reduce((max, row) => Math.max(max, row.sortOrder), -1) + 1
  const [row] = await getDb()
    .insert(timetablePeriods)
    .values({
      schoolId: school.id,
      academicYearId: input.academicYearId,
      periodNumber: nextNumber,
      label: input.label,
      startTime: input.startTime,
      endTime: input.endTime,
      sortOrder,
      periodType: input.periodType,
      status: "active",
    })
    .returning()
  await insertSchoolAudit(getDb(), {
    schoolId: school.id,
    actorAdminId: actorId,
    action: "school.timetable_period_created",
    entityType: "timetable_period",
    entityId: row!.id,
    afterData: publicPeriod({ ...row!, periodNumber: row!.periodNumber, periodType: row!.periodType, status: row!.status }),
    ...meta,
  })
  return publicPeriod({
    id: row!.id,
    periodNumber: row!.periodNumber,
    label: row!.label,
    startTime: row!.startTime,
    endTime: row!.endTime,
    sortOrder: row!.sortOrder,
    periodType: row!.periodType,
    status: row!.status,
  })
}

export async function updatePeriod(
  school: ResolvedSchool,
  actorId: string,
  id: string,
  input: { label?: string; startTime?: string; endTime?: string; periodType?: PeriodInfo["periodType"]; confirm?: boolean },
  meta: Meta,
) {
  const [current] = await getDb()
    .select()
    .from(timetablePeriods)
    .where(and(eq(timetablePeriods.schoolId, school.id), eq(timetablePeriods.id, id)))
    .limit(1)
  if (!current || current.status === "archived") {
    throw new ApiError(404, "NOT_FOUND", "The period was not found.")
  }
  const next = {
    label: input.label ?? current.label,
    startTime: input.startTime ?? current.startTime,
    endTime: input.endTime ?? current.endTime,
    periodType: input.periodType ?? current.periodType,
  }
  assertTimes(next.startTime, next.endTime)
  const ctx = await contextFor(school.id, current.academicYearId)
  assertNoPeriodOverlap(ctx.periods, { id, startTime: next.startTime, endTime: next.endTime })
  const used = ctx.entries.filter((entry) => entry.periodId === id)
  if (next.periodType !== "teaching" && used.length > 0) {
    throw new ApiError(409, "PERIOD_IN_USE", "This period has classes. Move them before turning it into a break.")
  }
  const timeChanged = next.startTime !== current.startTime || next.endTime !== current.endTime
  if (timeChanged && used.length > 0 && !input.confirm) {
    return {
      applied: false as const,
      affectedEntryCount: used.length,
      message: `${used.length} classes use this period. Confirm to change the time and keep those classes on it.`,
    }
  }
  const [row] = await getDb()
    .update(timetablePeriods)
    .set({ ...next, updatedAt: new Date() })
    .where(eq(timetablePeriods.id, id))
    .returning()
  await insertSchoolAudit(getDb(), {
    schoolId: school.id,
    actorAdminId: actorId,
    action: "school.timetable_period_updated",
    entityType: "timetable_period",
    entityId: id,
    beforeData: { label: current.label, startTime: current.startTime, endTime: current.endTime, periodType: current.periodType },
    afterData: next,
    ...meta,
  })
  return {
    applied: true as const,
    period: publicPeriod({
      id: row!.id,
      periodNumber: row!.periodNumber,
      label: row!.label,
      startTime: row!.startTime,
      endTime: row!.endTime,
      sortOrder: row!.sortOrder,
      periodType: row!.periodType,
      status: row!.status,
    }),
  }
}

export async function reorderPeriods(
  school: ResolvedSchool,
  actorId: string,
  academicYearId: string,
  periodIds: string[],
  meta: Meta,
) {
  const ctx = await contextFor(school.id, academicYearId)
  const visible = ctx.periods.filter((row) => row.status !== "archived")
  if (periodIds.length !== visible.length || visible.some((row) => !periodIds.includes(row.id))) {
    throw new ApiError(400, "VALIDATION_ERROR", "Include every current period when reordering.")
  }
  const db = getDb()
  await db.transaction(async (tx) => {
    let teachingNumber = 1
    for (let index = 0; index < periodIds.length; index += 1) {
      const period = visible.find((row) => row.id === periodIds[index])!
      await tx
        .update(timetablePeriods)
        .set({
          sortOrder: index,
          periodNumber: period.periodType === "teaching" ? teachingNumber++ : null,
          updatedAt: new Date(),
        })
        .where(and(eq(timetablePeriods.id, period.id), eq(timetablePeriods.schoolId, school.id)))
    }
  })
  await insertSchoolAudit(getDb(), {
    schoolId: school.id,
    actorAdminId: actorId,
    action: "school.timetable_periods_reordered",
    entityType: "timetable_period",
    entityId: academicYearId,
    afterData: { periodIds },
    ...meta,
  })
  return listPeriods(school, academicYearId)
}

async function entriesUsingPeriod(schoolId: string, periodId: string) {
  return getDb()
    .select()
    .from(timetableEntries)
    .where(
      and(eq(timetableEntries.schoolId, schoolId), eq(timetableEntries.periodId, periodId), eq(timetableEntries.status, "active")),
    )
}

export async function archivePeriod(school: ResolvedSchool, actorId: string, id: string, meta: Meta) {
  const [current] = await getDb()
    .select()
    .from(timetablePeriods)
    .where(and(eq(timetablePeriods.schoolId, school.id), eq(timetablePeriods.id, id)))
    .limit(1)
  if (!current || current.status === "archived") {
    throw new ApiError(404, "NOT_FOUND", "The period was not found.")
  }
  const used = await entriesUsingPeriod(school.id, id)
  if (used.length > 0) {
    const ctx = await contextFor(school.id, current.academicYearId)
    const labels = [
      ...new Set(
        ctx.entries
          .filter((entry) => entry.periodId === id)
          .map((entry) => classLabel(entry.gradeName, entry.sectionName)),
      ),
    ]
    throw new ApiError(
      409,
      "PERIOD_IN_USE",
      `This period is used by ${used.length} classes (${labels.slice(0, 6).join(", ")}). Move or archive those classes first.`,
    )
  }
  await getDb()
    .update(timetablePeriods)
    .set({ status: "archived", updatedAt: new Date() })
    .where(eq(timetablePeriods.id, id))
  await insertSchoolAudit(getDb(), {
    schoolId: school.id,
    actorAdminId: actorId,
    action: "school.timetable_period_archived",
    entityType: "timetable_period",
    entityId: id,
    beforeData: { label: current.label, status: current.status },
    afterData: { status: "archived" },
    ...meta,
  })
}

export async function setPeriodStatus(
  school: ResolvedSchool,
  actorId: string,
  id: string,
  status: "active" | "suspended",
  meta: Meta,
) {
  const [current] = await getDb()
    .select()
    .from(timetablePeriods)
    .where(and(eq(timetablePeriods.schoolId, school.id), eq(timetablePeriods.id, id)))
    .limit(1)
  if (!current || current.status === "archived") {
    throw new ApiError(404, "NOT_FOUND", "The period was not found.")
  }
  if (status === "active") {
    const ctx = await contextFor(school.id, current.academicYearId)
    assertNoPeriodOverlap(ctx.periods, { id, startTime: current.startTime, endTime: current.endTime })
  }
  await getDb().update(timetablePeriods).set({ status, updatedAt: new Date() }).where(eq(timetablePeriods.id, id))
  await insertSchoolAudit(getDb(), {
    schoolId: school.id,
    actorAdminId: actorId,
    action: status === "suspended" ? "school.timetable_period_suspended" : "school.timetable_period_restored",
    entityType: "timetable_period",
    entityId: id,
    beforeData: { status: current.status },
    afterData: { status },
    ...meta,
  })
}

function compareRoomLabels(left: string, right: string) {
  return left.localeCompare(right, undefined, { numeric: true, sensitivity: "base" })
}

export async function listRooms(school: ResolvedSchool) {
  const rows = await getDb()
    .select()
    .from(schoolRooms)
    .where(eq(schoolRooms.schoolId, school.id))
  return rows
    .map((row) => ({
      id: row.id,
      name: row.name,
      code: row.code,
      capacity: row.capacity,
      roomType: row.roomType,
      status: row.status,
    }))
    .sort((left, right) => {
      const byName = compareRoomLabels(left.name, right.name)
      if (byName !== 0) {
        return byName
      }
      return compareRoomLabels(left.code, right.code)
    })
}

export async function createRoom(
  school: ResolvedSchool,
  actorId: string,
  input: { name: string; code: string; capacity?: number; roomType?: string },
  meta: Meta,
) {
  try {
    const [row] = await getDb()
      .insert(schoolRooms)
      .values({
        schoolId: school.id,
        name: input.name,
        code: input.code,
        capacity: input.capacity ?? null,
        roomType: input.roomType?.trim() || null,
        status: "active",
      })
      .returning()
    await insertSchoolAudit(getDb(), {
      schoolId: school.id,
      actorAdminId: actorId,
      action: "school.timetable_room_created",
      entityType: "school_room",
      entityId: row!.id,
      afterData: { name: row!.name, code: row!.code },
      ...meta,
    })
    return row!
  } catch (error) {
    const message = error instanceof Error ? error.message.toLowerCase() : ""
    if (message.includes("duplicate") || message.includes("unique")) {
      throw new ApiError(409, "CODE_TAKEN", "That room code is already in use.")
    }
    throw error
  }
}

export async function updateRoom(
  school: ResolvedSchool,
  actorId: string,
  id: string,
  input: { name?: string; code?: string; capacity?: number; roomType?: string },
  meta: Meta,
) {
  const [current] = await getDb()
    .select()
    .from(schoolRooms)
    .where(and(eq(schoolRooms.schoolId, school.id), eq(schoolRooms.id, id)))
    .limit(1)
  if (!current) {
    throw new ApiError(404, "NOT_FOUND", "The classroom was not found.")
  }
  try {
    const [row] = await getDb()
      .update(schoolRooms)
      .set({
        name: input.name ?? current.name,
        code: input.code ?? current.code,
        capacity: input.capacity !== undefined ? input.capacity : current.capacity,
        roomType: input.roomType !== undefined ? input.roomType.trim() || null : current.roomType,
        updatedAt: new Date(),
      })
      .where(eq(schoolRooms.id, id))
      .returning()
    await insertSchoolAudit(getDb(), {
      schoolId: school.id,
      actorAdminId: actorId,
      action: "school.timetable_room_updated",
      entityType: "school_room",
      entityId: id,
      beforeData: { name: current.name, code: current.code },
      afterData: { name: row!.name, code: row!.code },
      ...meta,
    })
    return row!
  } catch (error) {
    const message = error instanceof Error ? error.message.toLowerCase() : ""
    if (message.includes("duplicate") || message.includes("unique")) {
      throw new ApiError(409, "CODE_TAKEN", "That room code is already in use.")
    }
    throw error
  }
}

export async function archiveRoom(school: ResolvedSchool, actorId: string, id: string, meta: Meta) {
  const [current] = await getDb()
    .select()
    .from(schoolRooms)
    .where(and(eq(schoolRooms.schoolId, school.id), eq(schoolRooms.id, id)))
    .limit(1)
  if (!current || current.status === "archived") {
    throw new ApiError(404, "NOT_FOUND", "The classroom was not found.")
  }
  const used = await getDb()
    .select({ id: timetableEntries.id })
    .from(timetableEntries)
    .where(and(eq(timetableEntries.schoolId, school.id), eq(timetableEntries.roomId, id), eq(timetableEntries.status, "active")))
  if (used.length > 0) {
    throw new ApiError(409, "ROOM_IN_USE", `This classroom is used by ${used.length} classes. Reassign them before archiving it.`)
  }
  await getDb().update(schoolRooms).set({ status: "archived", updatedAt: new Date() }).where(eq(schoolRooms.id, id))
  await insertSchoolAudit(getDb(), {
    schoolId: school.id,
    actorAdminId: actorId,
    action: "school.timetable_room_archived",
    entityType: "school_room",
    entityId: id,
    beforeData: { status: "active" },
    afterData: { status: "archived" },
    ...meta,
  })
}

function summaries(placements: Placement[]) {
  return placements.slice(0, 12).map((placement) => ({
    path: "timetable",
    message: `${placement.entry.subjectName} · ${classLabel(placement.entry.gradeName, placement.entry.sectionName)} · ${placement.entry.teacherName}`,
  }))
}

function matchingPlacements(ctx: ScheduleContext, input: SuspendEntryInput, entryId?: string): Placement[] {
  return placementsOnDate(ctx, input.occurrenceDate).filter((placement) => {
    if (placement.periodId !== input.fromPeriodId) {
      return false
    }
    if (input.scope === "occurrence") {
      return placement.entry.id === entryId
    }
    if (input.scope === "section_period") {
      return placement.entry.sectionId === (input.sectionId ?? placement.entry.sectionId)
    }
    if (input.scope === "teacher_period") {
      return placement.entry.teacherId === (input.teacherId ?? placement.entry.teacherId)
    }
    if (input.scope === "room_period") {
      return placement.entry.roomId === (input.roomId ?? placement.entry.roomId)
    }
    return true
  })
}

export async function suspendClasses(
  school: ResolvedSchool,
  actorId: string,
  input: SuspendEntryInput & { entryId?: string; academicYearId?: string; revision?: number },
  meta: Meta,
) {
  if (input.scope === "occurrence" && !input.entryId) {
    throw new ApiError(400, "VALIDATION_ERROR", "Choose the class to suspend.")
  }
  if (input.scope === "section_period" && !input.sectionId && !input.entryId) {
    throw new ApiError(400, "VALIDATION_ERROR", "Choose the section whose class should be suspended.")
  }
  const entry = input.entryId ? await loadEntry(school.id, input.entryId) : null
  if (entry && input.revision !== undefined) {
    assertRevision(entry.revision, input.revision)
  }
  let yearId = entry?.academicYearId ?? input.academicYearId
  if (!yearId) {
    const [period] = await getDb()
      .select()
      .from(timetablePeriods)
      .where(and(eq(timetablePeriods.schoolId, school.id), eq(timetablePeriods.id, input.fromPeriodId)))
      .limit(1)
    yearId = period?.academicYearId
  }
  if (!yearId) {
    throw new ApiError(404, "NOT_FOUND", "The period was not found.")
  }
  const sectionId = input.sectionId ?? entry?.sectionId
  const teacherId = input.teacherId ?? entry?.teacherId
  const roomId = input.roomId ?? entry?.roomId
  const scoped = { ...input, sectionId, teacherId, roomId }
  const ctx = await contextFor(school.id, yearId)
  periodOrThrow(ctx, input.fromPeriodId)
  const matches = matchingPlacements(ctx, scoped, input.entryId)
  if (input.scope === "occurrence" && matches.length === 0) {
    throw new ApiError(404, "NOT_FOUND", "That class is not on the timetable for this date and period.")
  }
  if (!input.confirm) {
    return { applied: false as const, affectedCount: matches.length, entries: summaries(matches) }
  }
  if (input.scope === "school_period" && input.confirm !== true) {
    return { applied: false as const, affectedCount: matches.length, entries: summaries(matches) }
  }
  const newlySuspended = matches.filter((placement) => !placement.suspended)
  const db = getDb()
  const pendingDelivery = await db.transaction(async (tx) => {
    for (const placement of matches) {
      if (placement.suspended) {
        continue
      }
      await tx.insert(timetableOverrides).values({
        schoolId: school.id,
        entryId: placement.entry.id,
        occurrenceDate: placement.originDate,
        kind: "suspend",
        reason: input.reason,
        description: input.description?.trim() || null,
        scope: input.scope,
        createdByAdminId: actorId,
      })
    }
    if (input.scope === "school_period" || input.scope === "section_period") {
      await tx.insert(timetablePeriodClosures).values({
        schoolId: school.id,
        academicYearId: yearId,
        periodId: input.fromPeriodId,
        occurrenceDate: input.occurrenceDate,
        sectionId: input.scope === "section_period" ? sectionId ?? null : null,
        reason: input.reason,
        description: input.description?.trim() || null,
        createdByAdminId: actorId,
      })
    }

    const created: CreatedRecipientRecord[] = []
    for (const placement of newlySuspended) {
      const snapshot = entrySnapshotFromSchedule(placement.entry)
      const keyScope = input.entryId ?? `${input.scope}:${input.occurrenceDate}:${placement.entry.id}`
      created.push(
        ...(await notifyTimetablePeriodCancelled({
          school,
          snapshot,
          occurrenceDate: placement.date,
          idempotencyKey: `timetable:suspend:${keyScope}:${placement.originDate}:${placement.entry.id}`,
          sourceEntityId: placement.entry.id,
          executor: tx,
        })),
      )
    }
    return created
  })
  await insertSchoolAudit(getDb(), {
    schoolId: school.id,
    actorAdminId: actorId,
    action: "school.timetable_entry_suspended",
    entityType: "timetable_entry",
    entityId: input.entryId ?? input.fromPeriodId,
    afterData: { scope: input.scope, date: input.occurrenceDate, affectedCount: matches.length, reason: input.reason },
    ...meta,
  })
  scheduleTimetableNotificationDelivery(pendingDelivery)

  return { applied: true as const, affectedCount: matches.length, entries: summaries(matches) }
}

export async function createEntry(school: ResolvedSchool, actorId: string, input: EntryWriteInput, meta: Meta) {
  const year = await requireYear(school.id, input.academicYearId)
  const schedule = resolveSchedule(input, year.startDate, year.endDate)
  await assertSchedulingRefs(school.id, input)
  const ctx = await contextFor(school.id, input.academicYearId)
  const period = periodOrThrow(ctx, input.periodId)
  if (period.periodType !== "teaching" || period.status !== "active") {
    throw new ApiError(400, "VALIDATION_ERROR", "Classes can only be placed in an active teaching period.")
  }
  const proposal =
    input.schedule === "date"
      ? {
          sectionId: input.sectionId,
          teacherId: input.teacherId,
          roomId: input.roomId,
          periodId: input.periodId,
          dates: [schedule.effectiveFrom!] as string[],
        }
      : null

  const row = await getDb().transaction(async (tx) => {
    const fresh = await contextFor(school.id, input.academicYearId)
    if (proposal) {
      throwConflicts(findConflicts(fresh, proposal))
    } else {
      throwConflicts(
        weeklySeriesConflicts(fresh, {
          sectionId: input.sectionId,
          teacherId: input.teacherId,
          roomId: input.roomId,
          periodId: input.periodId,
          dayOfWeek: schedule.dayOfWeek,
          effectiveFrom: schedule.effectiveFrom,
          effectiveUntil: schedule.effectiveUntil,
        }),
      )
    }
    const [inserted] = await tx
      .insert(timetableEntries)
      .values({
        schoolId: school.id,
        academicYearId: input.academicYearId,
        sectionId: input.sectionId,
        subjectId: input.subjectId,
        teacherId: input.teacherId,
        roomId: input.roomId,
        periodId: input.periodId,
        dayOfWeek: schedule.dayOfWeek,
        notes: input.notes?.trim() || null,
        effectiveFrom: schedule.effectiveFrom,
        effectiveUntil: schedule.effectiveUntil,
        createdByAdminId: actorId,
        updatedByAdminId: actorId,
      })
      .returning()
    return inserted!
  })
  await insertSchoolAudit(getDb(), {
    schoolId: school.id,
    actorAdminId: actorId,
    action: "school.timetable_entry_created",
    entityType: "timetable_entry",
    entityId: row.id,
    afterData: publicEntry(row),
    ...meta,
  })
  return publicEntry(row)
}

type EntryUpdateInput = EntryWriteInput & {
  revision: number
  changeScope?: "occurrence" | "future" | "series"
  occurrenceDate?: string
  fromPeriodId?: string
}

export async function updateEntry(
  school: ResolvedSchool,
  actorId: string,
  id: string,
  input: EntryUpdateInput,
  meta: Meta,
) {
  const current = await loadEntry(school.id, id)
  assertRevision(current.revision, input.revision)
  const recurring = isRecurringEntry(current)
  const changeScope = input.changeScope ?? "series"
  if (recurring && changeScope === "occurrence") {
    return updateEntryOccurrence(school, actorId, id, current, input, meta)
  }
  if (recurring && changeScope === "future") {
    return updateEntryFromDate(school, actorId, id, current, input, meta)
  }
  const year = await requireYear(school.id, input.academicYearId)
  const schedule = resolveSchedule(input, year.startDate, year.endDate)
  await assertSchedulingRefs(school.id, input)
  const ctx = await contextFor(school.id, input.academicYearId)
  const beforeScheduleEntry = ctx.entries.find((entry) => entry.id === id) ?? null
  const period = periodOrThrow(ctx, input.periodId)
  if (period.periodType !== "teaching" || period.status !== "active") {
    throw new ApiError(400, "VALIDATION_ERROR", "Classes can only be placed in an active teaching period.")
  }
  const row = await getDb().transaction(async (tx) => {
    const fresh = await contextFor(school.id, input.academicYearId)
    if (input.schedule === "date") {
      throwConflicts(
        findConflicts(fresh, {
          ignoreEntryId: id,
          sectionId: input.sectionId,
          teacherId: input.teacherId,
          roomId: input.roomId,
          periodId: input.periodId,
          dates: [schedule.effectiveFrom!],
        }),
      )
    } else {
      throwConflicts(
        weeklySeriesConflicts(fresh, {
          ignoreEntryId: id,
          sectionId: input.sectionId,
          teacherId: input.teacherId,
          roomId: input.roomId,
          periodId: input.periodId,
          dayOfWeek: schedule.dayOfWeek,
          effectiveFrom: schedule.effectiveFrom,
          effectiveUntil: schedule.effectiveUntil,
        }),
      )
    }
    const [updated] = await tx
      .update(timetableEntries)
      .set({
        academicYearId: input.academicYearId,
        sectionId: input.sectionId,
        subjectId: input.subjectId,
        teacherId: input.teacherId,
        roomId: input.roomId,
        periodId: input.periodId,
        dayOfWeek: schedule.dayOfWeek,
        notes: input.notes?.trim() || null,
        effectiveFrom: schedule.effectiveFrom,
        effectiveUntil: schedule.effectiveUntil,
        revision: current.revision + 1,
        updatedByAdminId: actorId,
        updatedAt: new Date(),
      })
      .where(and(eq(timetableEntries.id, id), eq(timetableEntries.revision, current.revision)))
      .returning()
    if (!updated) {
      throw new ApiError(409, "STALE_REVISION", "This class was changed by someone else. Reload the timetable and try again.")
    }
    return updated
  })
  await insertSchoolAudit(getDb(), {
    schoolId: school.id,
    actorAdminId: actorId,
    action: "school.timetable_entry_updated",
    entityType: "timetable_entry",
    entityId: id,
    beforeData: publicEntry(current),
    afterData: publicEntry(row),
    ...meta,
  })

  let pendingDelivery: CreatedRecipientRecord[] = []
  if (beforeScheduleEntry && timetablePersistedEntryMeaningfullyChanged(current, row)) {
    const ctxAfter = await contextFor(school.id, input.academicYearId)
    const afterScheduleEntry = ctxAfter.entries.find((entry) => entry.id === id)
    if (afterScheduleEntry) {
      const occurrenceDate =
        schedule.effectiveFrom && schedule.effectiveUntil && schedule.effectiveFrom === schedule.effectiveUntil
          ? schedule.effectiveFrom
          : todayInSchoolTimezone()
      pendingDelivery = await dispatchTimetableEntryChange({
        school,
        before: entrySnapshotFromSchedule(beforeScheduleEntry),
        after: entrySnapshotFromSchedule(afterScheduleEntry),
        occurrenceDate,
        idempotencySuffix: `series-update:${id}:r${row.revision}`,
      })
    }
  }
  scheduleTimetableNotificationDelivery(pendingDelivery)

  return publicEntry(row)
}

async function updateEntryOccurrence(
  school: ResolvedSchool,
  actorId: string,
  id: string,
  current: typeof timetableEntries.$inferSelect,
  input: EntryUpdateInput,
  meta: Meta,
) {
  if (!input.occurrenceDate || !input.fromPeriodId) {
    throw new ApiError(400, "VALIDATION_ERROR", "Choose the date and period for this one-time change.")
  }
  const year = await requireYear(school.id, input.academicYearId)
  await assertSchedulingRefs(school.id, input)
  const ctx = await contextFor(school.id, input.academicYearId)
  const placement = placementFor(ctx, id, input.occurrenceDate, input.fromPeriodId)
  const period = periodOrThrow(ctx, input.periodId)
  if (period.periodType !== "teaching" || period.status !== "active") {
    throw new ApiError(400, "VALIDATION_ERROR", "Classes can only be placed in an active teaching period.")
  }
  const oneOffDate = input.schedule === "date" && input.date ? input.date : placement.date
  const oneOffSchedule = resolveSchedule({ ...input, schedule: "date", date: oneOffDate }, year.startDate, year.endDate)
  const originDate = placement.originDate
  const row = await getDb().transaction(async (tx) => {
    const fresh = await contextFor(school.id, input.academicYearId)
    throwConflicts(
      findConflicts(fresh, {
        ignoreEntryId: id,
        sectionId: input.sectionId,
        teacherId: input.teacherId,
        roomId: input.roomId,
        periodId: input.periodId,
        dates: [oneOffDate],
      }),
    )
    const [suspendExisting] = await tx
      .select()
      .from(timetableOverrides)
      .where(
        and(
          eq(timetableOverrides.entryId, id),
          eq(timetableOverrides.occurrenceDate, originDate),
          eq(timetableOverrides.kind, "suspend"),
          isNull(timetableOverrides.supersededAt),
        ),
      )
      .limit(1)
    if (!suspendExisting) {
      await tx.insert(timetableOverrides).values({
        schoolId: school.id,
        entryId: id,
        occurrenceDate: originDate,
        kind: "suspend",
        scope: "occurrence",
        reason: "administrative",
        description: "Replaced by a date-specific class",
        createdByAdminId: actorId,
      })
    }
    const [bumped] = await tx
      .update(timetableEntries)
      .set({ revision: current.revision + 1, updatedByAdminId: actorId, updatedAt: new Date() })
      .where(and(eq(timetableEntries.id, id), eq(timetableEntries.revision, current.revision)))
      .returning()
    if (!bumped) {
      throw new ApiError(409, "STALE_REVISION", "This class was changed by someone else. Reload the timetable and try again.")
    }
    const [created] = await tx
      .insert(timetableEntries)
      .values({
        schoolId: school.id,
        academicYearId: input.academicYearId,
        sectionId: input.sectionId,
        subjectId: input.subjectId,
        teacherId: input.teacherId,
        roomId: input.roomId,
        periodId: input.periodId,
        dayOfWeek: oneOffSchedule.dayOfWeek,
        notes: input.notes?.trim() || null,
        effectiveFrom: oneOffDate,
        effectiveUntil: oneOffDate,
        createdByAdminId: actorId,
        updatedByAdminId: actorId,
      })
      .returning()
    return created!
  })
  await insertSchoolAudit(getDb(), {
    schoolId: school.id,
    actorAdminId: actorId,
    action: "school.timetable_entry_occurrence_updated",
    entityType: "timetable_entry",
    entityId: id,
    beforeData: { ...publicEntry(current), occurrenceDate: input.occurrenceDate, scope: "occurrence" },
    afterData: { parentEntryId: id, occurrence: publicEntry(row) },
    ...meta,
  })

  const parentBefore = ctx.entries.find((entry) => entry.id === id)
  const ctxAfter = await contextFor(school.id, input.academicYearId)
  const afterOccurrence = ctxAfter.entries.find((entry) => entry.id === row.id)
  if (parentBefore && afterOccurrence) {
    const pending = await dispatchTimetableEntryChange({
      school,
      before: entrySnapshotFromSchedule(parentBefore),
      after: entrySnapshotFromSchedule(afterOccurrence),
      occurrenceDate: oneOffDate,
      idempotencySuffix: `occurrence-update:${id}:${oneOffDate}`,
    })
    scheduleTimetableNotificationDelivery(pending)
  }

  return publicEntry(row)
}

async function updateEntryFromDate(
  school: ResolvedSchool,
  actorId: string,
  id: string,
  current: typeof timetableEntries.$inferSelect,
  input: EntryUpdateInput,
  meta: Meta,
) {
  if (!input.occurrenceDate || !input.fromPeriodId) {
    throw new ApiError(400, "VALIDATION_ERROR", "Choose the date from which the weekly schedule should change.")
  }
  const year = await requireYear(school.id, input.academicYearId)
  const schedule = resolveSchedule(input, year.startDate, year.endDate)
  await assertSchedulingRefs(school.id, input)
  const ctx = await contextFor(school.id, input.academicYearId)
  const placement = placementFor(ctx, id, input.occurrenceDate, input.fromPeriodId)
  const period = periodOrThrow(ctx, input.periodId)
  if (period.periodType !== "teaching" || period.status !== "active") {
    throw new ApiError(400, "VALIDATION_ERROR", "Classes can only be placed in an active teaching period.")
  }
  throwConflicts(
    weeklySeriesConflicts(ctx, {
      ignoreEntryId: id,
      sectionId: input.sectionId,
      teacherId: input.teacherId,
      roomId: input.roomId,
      periodId: input.periodId,
      dayOfWeek: schedule.dayOfWeek,
      effectiveFrom: placement.originDate,
      effectiveUntil: schedule.effectiveUntil,
    }),
  )
  const until = addDays(placement.originDate, -1)
  const closedId = id
  const created = await getDb().transaction(async (tx) => {
    const fresh = await contextFor(school.id, input.academicYearId)
    throwConflicts(
      weeklySeriesConflicts(fresh, {
        ignoreEntryId: id,
        sectionId: input.sectionId,
        teacherId: input.teacherId,
        roomId: input.roomId,
        periodId: input.periodId,
        dayOfWeek: schedule.dayOfWeek,
        effectiveFrom: placement.originDate,
        effectiveUntil: schedule.effectiveUntil,
      }),
    )
    const [closed] = await tx
      .update(timetableEntries)
      .set({ effectiveUntil: until, revision: current.revision + 1, updatedByAdminId: actorId, updatedAt: new Date() })
      .where(and(eq(timetableEntries.id, id), eq(timetableEntries.revision, current.revision)))
      .returning()
    if (!closed) {
      throw new ApiError(409, "STALE_REVISION", "This class was changed by someone else. Reload the timetable and try again.")
    }
    const [row] = await tx
      .insert(timetableEntries)
      .values({
        schoolId: school.id,
        academicYearId: input.academicYearId,
        sectionId: input.sectionId,
        subjectId: input.subjectId,
        teacherId: input.teacherId,
        roomId: input.roomId,
        periodId: input.periodId,
        dayOfWeek: schedule.dayOfWeek,
        notes: input.notes?.trim() || null,
        effectiveFrom: placement.originDate,
        effectiveUntil: current.effectiveUntil,
        createdByAdminId: actorId,
        updatedByAdminId: actorId,
      })
      .returning()
    return row!
  })
  await insertSchoolAudit(getDb(), {
    schoolId: school.id,
    actorAdminId: actorId,
    action: "school.timetable_entry_future_updated",
    entityType: "timetable_entry",
    entityId: closedId,
    beforeData: publicEntry(current),
    afterData: { effectiveFrom: placement.originDate, newEntry: publicEntry(created) },
    ...meta,
  })

  const beforeSchedule = ctx.entries.find((entry) => entry.id === id)
  const ctxAfter = await contextFor(school.id, input.academicYearId)
  const afterSchedule = ctxAfter.entries.find((entry) => entry.id === created.id)
  if (beforeSchedule && afterSchedule) {
    const pending = await dispatchTimetableEntryChange({
      school,
      before: entrySnapshotFromSchedule(beforeSchedule),
      after: entrySnapshotFromSchedule(afterSchedule),
      occurrenceDate: placement.originDate,
      idempotencySuffix: `future-update:${closedId}:${placement.originDate}`,
    })
    scheduleTimetableNotificationDelivery(pending)
  }

  return publicEntry(created)
}

export async function archiveEntry(school: ResolvedSchool, actorId: string, id: string, revision: number, meta: Meta) {
  const current = await loadEntry(school.id, id)
  assertRevision(current.revision, revision)
  const [row] = await getDb()
    .update(timetableEntries)
    .set({ status: "archived", revision: current.revision + 1, updatedByAdminId: actorId, updatedAt: new Date() })
    .where(and(eq(timetableEntries.id, id), eq(timetableEntries.revision, revision)))
    .returning()
  if (!row) {
    throw new ApiError(409, "STALE_REVISION", "This class was changed by someone else. Reload the timetable and try again.")
  }
  await insertSchoolAudit(getDb(), {
    schoolId: school.id,
    actorAdminId: actorId,
    action: "school.timetable_entry_archived",
    entityType: "timetable_entry",
    entityId: id,
    beforeData: publicEntry(current),
    afterData: { status: "archived" },
    ...meta,
  })
}

export async function moveEntry(school: ResolvedSchool, actorId: string, id: string, input: MoveInput, meta: Meta) {
  const current = await loadEntry(school.id, id)
  assertRevision(current.revision, input.revision)
  const ctx = await contextFor(school.id, current.academicYearId)
  const placement = placementFor(ctx, id, input.occurrenceDate, input.fromPeriodId)
  const target = periodOrThrow(ctx, input.targetPeriodId)
  if (target.periodType !== "teaching" || target.status !== "active") {
    throw new ApiError(400, "VALIDATION_ERROR", "Move the class to an active teaching period.")
  }
  if (input.scope !== "occurrence" && !isPatternPlacement(placement)) {
    throw new ApiError(
      400,
      "VALIDATION_ERROR",
      "This date was already moved on its own. Move only this date, or change the weekly schedule from its regular day.",
    )
  }
  const sameSlot = input.targetDate === placement.date && input.targetPeriodId === placement.periodId
  if (sameSlot) {
    throw new ApiError(400, "VALIDATION_ERROR", "Choose a different date or period.")
  }
  throwConflicts(
    findConflicts(ctx, {
      ignoreEntryId: id,
      sectionId: current.sectionId,
      teacherId: current.teacherId,
      roomId: current.roomId,
      periodId: input.targetPeriodId,
      dates: [input.targetDate],
    }),
  )
  if (input.scope === "future" || input.scope === "series") {
    throwConflicts(
      weeklySeriesConflicts(ctx, {
        ignoreEntryId: id,
        sectionId: current.sectionId,
        teacherId: current.teacherId,
        roomId: current.roomId,
        periodId: input.targetPeriodId,
        dayOfWeek: dayOfWeek(input.targetDate),
        effectiveFrom: input.scope === "future" ? input.targetDate : current.effectiveFrom,
        effectiveUntil: current.effectiveUntil,
      }),
    )
  }

  const db = getDb()
  if (input.scope === "occurrence") {
    const backToPattern = input.targetDate === placement.originDate && input.targetPeriodId === current.periodId && dayOfWeek(input.targetDate) === current.dayOfWeek
    await db.transaction(async (tx) => {
      const fresh = await contextFor(school.id, current.academicYearId)
      throwConflicts(
        findConflicts(fresh, {
          ignoreEntryId: id,
          sectionId: current.sectionId,
          teacherId: current.teacherId,
          roomId: current.roomId,
          periodId: input.targetPeriodId,
          dates: [input.targetDate],
        }),
      )
      const [existing] = await tx
        .select()
        .from(timetableOverrides)
        .where(
          and(
            eq(timetableOverrides.entryId, id),
            eq(timetableOverrides.occurrenceDate, placement.originDate),
            eq(timetableOverrides.kind, "relocate"),
            isNull(timetableOverrides.supersededAt),
          ),
        )
        .limit(1)
      const [latest] = await tx
        .select()
        .from(timetableEntries)
        .where(and(eq(timetableEntries.id, id), eq(timetableEntries.revision, current.revision)))
        .limit(1)
      if (!latest) {
        throw new ApiError(409, "STALE_REVISION", "This class was changed by someone else. Reload the timetable and try again.")
      }
      if (backToPattern) {
        if (existing) {
          await tx
            .update(timetableOverrides)
            .set({ supersededAt: new Date() })
            .where(eq(timetableOverrides.id, existing.id))
        }
      } else if (existing) {
        await tx
          .update(timetableOverrides)
          .set({ targetDate: input.targetDate, targetPeriodId: input.targetPeriodId })
          .where(eq(timetableOverrides.id, existing.id))
      } else {
        await tx.insert(timetableOverrides).values({
          schoolId: school.id,
          entryId: id,
          occurrenceDate: placement.originDate,
          kind: "relocate",
          scope: "occurrence",
          targetDate: input.targetDate,
          targetPeriodId: input.targetPeriodId,
          createdByAdminId: actorId,
        })
      }
      await tx
        .update(timetableEntries)
        .set({ revision: current.revision + 1, updatedByAdminId: actorId, updatedAt: new Date() })
        .where(and(eq(timetableEntries.id, id), eq(timetableEntries.revision, current.revision)))
    })
  } else if (input.scope === "future") {
    const until = addDays(placement.originDate, -1)
    await db.transaction(async (tx) => {
      const closed = await tx
        .update(timetableEntries)
        .set({ effectiveUntil: until, revision: current.revision + 1, updatedByAdminId: actorId, updatedAt: new Date() })
        .where(and(eq(timetableEntries.id, id), eq(timetableEntries.revision, current.revision)))
        .returning()
      if (closed.length === 0) {
        throw new ApiError(409, "STALE_REVISION", "This class was changed by someone else. Reload the timetable and try again.")
      }
      await tx.insert(timetableEntries).values({
        schoolId: school.id,
        academicYearId: current.academicYearId,
        sectionId: current.sectionId,
        subjectId: current.subjectId,
        teacherId: current.teacherId,
        roomId: current.roomId,
        periodId: input.targetPeriodId,
        dayOfWeek: dayOfWeek(input.targetDate),
        notes: current.notes,
        effectiveFrom: input.targetDate,
        effectiveUntil: current.effectiveUntil,
        createdByAdminId: actorId,
        updatedByAdminId: actorId,
      })
    })
  } else {
    await db.transaction(async (tx) => {
      const [row] = await tx
        .update(timetableEntries)
        .set({
          periodId: input.targetPeriodId,
          dayOfWeek: dayOfWeek(input.targetDate),
          effectiveFrom: current.effectiveFrom && current.effectiveUntil && current.effectiveFrom === current.effectiveUntil ? input.targetDate : current.effectiveFrom,
          effectiveUntil: current.effectiveFrom && current.effectiveUntil && current.effectiveFrom === current.effectiveUntil ? input.targetDate : current.effectiveUntil,
          revision: current.revision + 1,
          updatedByAdminId: actorId,
          updatedAt: new Date(),
        })
        .where(and(eq(timetableEntries.id, id), eq(timetableEntries.revision, current.revision)))
        .returning()
      if (!row) {
        throw new ApiError(409, "STALE_REVISION", "This class was changed by someone else. Reload the timetable and try again.")
      }
      await tx
        .update(timetableOverrides)
        .set({ supersededAt: new Date() })
        .where(and(eq(timetableOverrides.entryId, id), isNull(timetableOverrides.supersededAt)))
    })
  }
  await insertSchoolAudit(getDb(), {
    schoolId: school.id,
    actorAdminId: actorId,
    action: "school.timetable_entry_moved",
    entityType: "timetable_entry",
    entityId: id,
    beforeData: { date: placement.date, periodId: placement.periodId, originDate: placement.originDate },
    afterData: { scope: input.scope, targetDate: input.targetDate, targetPeriodId: input.targetPeriodId },
    ...meta,
  })

  const fromPeriod = periodOrThrow(ctx, placement.periodId)
  const toPeriod = periodOrThrow(ctx, input.targetPeriodId)
  const entryRow = ctx.entries.find((entry) => entry.id === id)
  if (entryRow) {
    const snapshot = entrySnapshotFromSchedule(entryRow)
    const pending = await notifyTimetableRescheduled({
      school,
      snapshot,
      occurrenceDate: placement.date,
      previousTime: formatTime12h(fromPeriod.startTime),
      previousDate: placement.date,
      newTime: formatTime12h(toPeriod.startTime),
      newDate: input.targetDate,
      idempotencyKey: `timetable:move:${id}:${input.scope}:${placement.originDate}:${input.targetDate}:${input.targetPeriodId}:r${current.revision + 1}`,
      sourceEntityId: id,
    })
    scheduleTimetableNotificationDelivery(pending)
  }

  return { id, scope: input.scope, targetDate: input.targetDate, targetPeriodId: input.targetPeriodId }
}

export async function restoreEntry(
  school: ResolvedSchool,
  actorId: string,
  id: string,
  input: { occurrenceDate: string; fromPeriodId: string; revision: number },
  meta: Meta,
) {
  const current = await loadEntry(school.id, id)
  assertRevision(current.revision, input.revision)
  const ctx = await contextFor(school.id, current.academicYearId)
  const placement = placementFor(ctx, id, input.occurrenceDate, input.fromPeriodId)
  if (!placement.suspended) {
    throw new ApiError(400, "VALIDATION_ERROR", "This class is not suspended on that date.")
  }
  const simulated: ScheduleContext = {
    ...ctx,
    overrides: ctx.overrides.filter(
      (row) => !(row.entryId === id && row.kind === "suspend" && row.occurrenceDate === placement.originDate),
    ),
  }
  throwConflicts(
    findConflicts(simulated, {
      ignoreEntryId: id,
      sectionId: current.sectionId,
      teacherId: current.teacherId,
      roomId: current.roomId,
      periodId: placement.periodId,
      dates: [placement.date],
    }),
  )
  const updated = await getDb()
    .update(timetableOverrides)
    .set({ supersededAt: new Date() })
    .where(
      and(
        eq(timetableOverrides.schoolId, school.id),
        eq(timetableOverrides.entryId, id),
        eq(timetableOverrides.kind, "suspend"),
        eq(timetableOverrides.occurrenceDate, placement.originDate),
        isNull(timetableOverrides.supersededAt),
      ),
    )
    .returning()
  if (updated.length === 0) {
    throw new ApiError(404, "NOT_FOUND", "The suspension was not found.")
  }
  await insertSchoolAudit(getDb(), {
    schoolId: school.id,
    actorAdminId: actorId,
    action: "school.timetable_entry_restored",
    entityType: "timetable_entry",
    entityId: id,
    afterData: { date: placement.date, originDate: placement.originDate },
    ...meta,
  })
}

function cardMatches(
  placement: Placement,
  filters: { subjectId?: string; roomId?: string; periodId?: string; status?: "scheduled" | "suspended"; q?: string },
) {
  if (filters.subjectId && placement.entry.subjectId !== filters.subjectId) {
    return false
  }
  if (filters.roomId && placement.entry.roomId !== filters.roomId) {
    return false
  }
  if (filters.periodId && placement.periodId !== filters.periodId) {
    return false
  }
  if (filters.status === "scheduled" && placement.suspended) {
    return false
  }
  if (filters.status === "suspended" && !placement.suspended) {
    return false
  }
  if (filters.q) {
    const haystack = [
      placement.entry.subjectName,
      placement.entry.subjectCode,
      placement.entry.teacherName,
      placement.entry.gradeName,
      placement.entry.sectionName,
      placement.entry.roomName,
    ]
      .join(" ")
      .toLowerCase()
    if (!haystack.includes(filters.q.toLowerCase())) {
      return false
    }
  }
  return true
}

export async function effectiveTimetable(
  school: ResolvedSchool,
  query: {
    academicYearId: string
    from: string
    to: string
    sectionId?: string
    teacherId?: string
    gradeId?: string
    subjectId?: string
    roomId?: string
    periodId?: string
    status?: "scheduled" | "suspended"
    q?: string
    includeNonWorking?: boolean
  },
) {
  if (query.from > query.to) {
    throw new ApiError(400, "VALIDATION_ERROR", "The start date must be on or before the end date.")
  }
  if (eachDate(query.from, query.to).length > 31) {
    throw new ApiError(400, "VALIDATION_ERROR", "Choose a range of 31 days or fewer.")
  }
  const year = await requireYear(school.id, query.academicYearId)
  const ctx = await contextFor(school.id, query.academicYearId)
  const needsSelection = !query.sectionId && !query.teacherId && !query.gradeId
  const today = todayInSchoolTimezone()
  const scoped = needsSelection
    ? []
    : ctx.entries.filter((entry) => {
        if (query.sectionId && entry.sectionId !== query.sectionId) {
          return false
        }
        if (query.gradeId && entry.gradeId !== query.gradeId) {
          return false
        }
        if (query.teacherId && entry.teacherId !== query.teacherId) {
          return false
        }
        return true
      })
  const periods = ctx.periods.filter((period) => period.status !== "archived").map(publicPeriod)
  const days = needsSelection
    ? []
    : eachDate(query.from, query.to)
        .filter((date) => {
          const working = ctx.workingDays.includes(dayOfWeek(date))
          const holiday = ctx.holidays.some((row) => row.date === date)
          if (query.includeNonWorking) {
            return true
          }
          return working || holiday
        })
        .map((date) => {
          const holiday = ctx.holidays.find((row) => row.date === date) ?? null
          const dow = dayOfWeek(date)
          if (holiday) {
            return {
              date,
              dayOfWeek: dow,
              weekday: weekdayName(dow),
              isToday: date === today,
              isWorking: ctx.workingDays.includes(dow),
              holiday: { title: holiday.title, description: holiday.description },
              slots: [],
            }
          }
          const placements = placementsOnDate({ ...ctx, entries: scoped }, date)
          return {
            date,
            dayOfWeek: dow,
            weekday: weekdayName(dow),
            isToday: date === today,
            isWorking: ctx.workingDays.includes(dow),
            holiday: null,
            slots: ctx.periods
              .filter((period) => period.status !== "archived")
              .map((period) => {
                const cards = placements
                  .filter((placement) => placement.periodId === period.id && cardMatches(placement, query))
                  .map((placement) => ({
                    entryId: placement.entry.id,
                    revision: placement.entry.revision,
                    subjectName: placement.entry.subjectName,
                    subjectCode: placement.entry.subjectCode,
                    teacherName: placement.entry.teacherName,
                    teacherId: placement.entry.teacherId,
                    classLabel: classLabel(placement.entry.gradeName, placement.entry.sectionName),
                    gradeName: placement.entry.gradeName,
                    sectionName: placement.entry.sectionName,
                    sectionId: placement.entry.sectionId,
                    gradeId: placement.entry.gradeId,
                    subjectId: placement.entry.subjectId,
                    roomId: placement.entry.roomId,
                    roomName: placement.entry.roomName,
                    startTime: formatTime12h(period.startTime),
                    endTime: formatTime12h(period.endTime),
                    notes: placement.entry.notes,
                    suspended: placement.suspended,
                    suspensionReason: placement.suspensionReason,
                    suspensionDescription: placement.suspensionDescription,
                    schedule: placement.entry.effectiveFrom && placement.entry.effectiveFrom === placement.entry.effectiveUntil ? "date" : "weekly",
                    originDate: placement.originDate,
                    effectiveFrom: placement.entry.effectiveFrom,
                    effectiveUntil: placement.entry.effectiveUntil,
                  }))
                const closure = ctx.closures.find(
                  (row) =>
                    row.periodId === period.id &&
                    row.occurrenceDate === date &&
                    (row.sectionId === null || scoped.some((entry) => entry.sectionId === row.sectionId) || query.sectionId === row.sectionId),
                )
                const kind = period.periodType !== "teaching"
                  ? "break"
                  : period.status === "suspended" && cards.length === 0
                    ? "period_suspended"
                    : closure && cards.length === 0
                      ? "period_suspended"
                      : cards.some((card) => card.suspended)
                        ? "suspended"
                        : cards.length > 0
                          ? "class"
                          : "empty"
                return { periodId: period.id, kind, cards }
              }),
          }
        })
  return {
    timezone: SCHOOL_TIMEZONE,
    academicYear: { id: year.id, name: year.name, startDate: year.startDate, endDate: year.endDate },
    needsSelection,
    from: query.from,
    to: query.to,
    periods,
    workingDays: ctx.workingDays,
    days,
  }
}

export async function entryHistory(school: ResolvedSchool, id: string) {
  await loadEntry(school.id, id).catch(async () => {
    const [anyRow] = await getDb()
      .select()
      .from(timetableEntries)
      .where(and(eq(timetableEntries.schoolId, school.id), eq(timetableEntries.id, id)))
      .limit(1)
    if (!anyRow) {
      throw new ApiError(404, "NOT_FOUND", "The timetable entry was not found.")
    }
    return anyRow
  })
  const rows = await getDb()
    .select({
      id: schoolAdminAuditLogs.id,
      action: schoolAdminAuditLogs.action,
      beforeData: schoolAdminAuditLogs.beforeData,
      afterData: schoolAdminAuditLogs.afterData,
      createdAt: schoolAdminAuditLogs.createdAt,
    })
    .from(schoolAdminAuditLogs)
    .where(and(eq(schoolAdminAuditLogs.schoolId, school.id), eq(schoolAdminAuditLogs.entityId, id)))
    .orderBy(desc(schoolAdminAuditLogs.createdAt))
    .limit(50)
  return rows.map((row) => ({ ...row, createdAt: row.createdAt.toISOString() }))
}

export async function restorePeriodDate(
  school: ResolvedSchool,
  actorId: string,
  periodId: string,
  input: { occurrenceDate: string; sectionId?: string },
  meta: Meta,
) {
  const filters = [
    eq(timetablePeriodClosures.schoolId, school.id),
    eq(timetablePeriodClosures.periodId, periodId),
    eq(timetablePeriodClosures.occurrenceDate, input.occurrenceDate),
    isNull(timetablePeriodClosures.restoredAt),
  ]
  const rows = await getDb()
    .select()
    .from(timetablePeriodClosures)
    .where(and(...filters))
  const match = rows.find((row) => (input.sectionId ? row.sectionId === input.sectionId : row.sectionId === null))
  if (!match) {
    throw new ApiError(404, "NOT_FOUND", "That period suspension was not found.")
  }
  await getDb()
    .update(timetablePeriodClosures)
    .set({ restoredAt: new Date() })
    .where(eq(timetablePeriodClosures.id, match.id))
  await insertSchoolAudit(getDb(), {
    schoolId: school.id,
    actorAdminId: actorId,
    action: "school.timetable_period_date_restored",
    entityType: "timetable_period",
    entityId: periodId,
    afterData: input,
    ...meta,
  })
}
