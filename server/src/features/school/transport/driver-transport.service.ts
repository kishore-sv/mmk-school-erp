import { and, asc, eq } from "drizzle-orm"
import { alias } from "drizzle-orm/pg-core"

import { getDb } from "../../../db"
import {
  grades,
  sections,
  studentEnrollments,
  students,
  studentTransportAssignments,
  transportDrivers,
  transportRouteStops,
  transportTrips,
} from "../../../db/schema"
import type { ResolvedSchool } from "../../../middleware/tenant-host"
import { ApiError } from "../../platform/errors"
import { assetUrl } from "../../../storage/asset-url"
import { getActiveAcademicYear } from "../academic-years/academic-years.service"
import { getTrackingTripDetail, loadDriverAssignment } from "./transport-trips.service"

export type DriverScheduleType = "morning_pickup" | "afternoon_drop"

export async function driverAssignmentExtras(school: ResolvedSchool, driverId: string) {
  const [driver] = await getDb()
    .select({
      name: transportDrivers.name,
      mobile: transportDrivers.mobile,
      photoObjectKey: transportDrivers.photoObjectKey,
    })
    .from(transportDrivers)
    .where(and(eq(transportDrivers.schoolId, school.id), eq(transportDrivers.id, driverId)))
    .limit(1)
  return {
    driver: driver
      ? {
          name: driver.name,
          mobile: driver.mobile,
          profilePhotoUrl: await assetUrl(driver.photoObjectKey),
        }
      : null,
    school: {
      code: school.schoolCode,
      name: school.name,
      logoUrl: await assetUrl(school.logoStorageKey),
    },
  }
}

export async function driverAssignedStudents(
  school: ResolvedSchool,
  driverId: string,
  scheduleType: DriverScheduleType,
) {
  const assignment = await loadDriverAssignment(school.id, driverId)
  if (!assignment) {
    return { students: [] as DriverStudentRow[] }
  }
  const year = await getActiveAcademicYear(school.id)
  if (!year) {
    return { students: [] as DriverStudentRow[] }
  }

  const pickupStop = alias(transportRouteStops, "pickup_stop")
  const dropStop = alias(transportRouteStops, "drop_stop")

  const rows = await getDb()
    .select({
      studentId: students.id,
      displayName: students.displayName,
      photoObjectKey: students.photoObjectKey,
      gradeName: grades.name,
      sectionName: sections.name,
      pickupStopId: studentTransportAssignments.pickupStopId,
      dropStopId: studentTransportAssignments.dropStopId,
      pickupStopName: pickupStop.stopName,
      pickupSequence: pickupStop.sequence,
      dropStopName: dropStop.stopName,
      dropSequence: dropStop.sequence,
    })
    .from(studentTransportAssignments)
    .innerJoin(students, eq(students.id, studentTransportAssignments.studentId))
    .innerJoin(
      studentEnrollments,
      eq(studentEnrollments.id, studentTransportAssignments.studentEnrollmentId),
    )
    .innerJoin(grades, eq(grades.id, studentEnrollments.gradeId))
    .innerJoin(sections, eq(sections.id, studentEnrollments.sectionId))
    .leftJoin(pickupStop, eq(pickupStop.id, studentTransportAssignments.pickupStopId))
    .leftJoin(dropStop, eq(dropStop.id, studentTransportAssignments.dropStopId))
    .where(
      and(
        eq(studentTransportAssignments.schoolId, school.id),
        eq(studentTransportAssignments.routeId, assignment.route.id),
        eq(studentTransportAssignments.academicYearId, year.id),
        eq(studentTransportAssignments.status, "active"),
      ),
    )
    .orderBy(asc(students.displayName))

  const studentsOut: DriverStudentRow[] = []
  for (const row of rows) {
    const journeyStop =
      scheduleType === "morning_pickup"
        ? row.pickupStopId
          ? {
              id: row.pickupStopId,
              stopName: row.pickupStopName ?? "",
              sequence: row.pickupSequence ?? 0,
            }
          : null
        : row.dropStopId
          ? {
              id: row.dropStopId,
              stopName: row.dropStopName ?? "",
              sequence: row.dropSequence ?? 0,
            }
          : null

    studentsOut.push({
      studentId: row.studentId,
      displayName: row.displayName,
      profilePhotoUrl: await assetUrl(row.photoObjectKey),
      classLabel: row.gradeName,
      sectionLabel: row.sectionName,
      stop: journeyStop,
    })
  }

  studentsOut.sort((a, b) => {
    const seqA = a.stop?.sequence ?? null
    const seqB = b.stop?.sequence ?? null
    if (seqA == null && seqB == null) {
      return a.displayName.localeCompare(b.displayName)
    }
    if (seqA == null) {
      return 1
    }
    if (seqB == null) {
      return -1
    }
    if (seqA !== seqB) {
      return seqA - seqB
    }
    return a.displayName.localeCompare(b.displayName)
  })

  return { students: studentsOut }
}

export type DriverStudentRow = {
  studentId: string
  displayName: string
  profilePhotoUrl: string | null
  classLabel: string
  sectionLabel: string
  stop: { id: string; stopName: string; sequence: number } | null
}

export async function driverTripTracking(school: ResolvedSchool, driverId: string, tripId: string) {
  const [owned] = await getDb()
    .select({ id: transportTrips.id })
    .from(transportTrips)
    .where(
      and(
        eq(transportTrips.schoolId, school.id),
        eq(transportTrips.id, tripId),
        eq(transportTrips.driverId, driverId),
      ),
    )
    .limit(1)
  if (!owned) {
    throw new ApiError(404, "NOT_FOUND", "Trip was not found.")
  }
  return getTrackingTripDetail(school, tripId)
}