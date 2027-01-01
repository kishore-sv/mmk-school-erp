import { and, desc, eq, inArray } from "drizzle-orm"

import { getDb } from "../../../db"
import { transportTrips } from "../../../db/schema"
import type { ResolvedSchool } from "../../../middleware/tenant-host"
import { ApiError } from "../../platform/errors"
import { getActiveAcademicYear } from "../academic-years/academic-years.service"
import { contextStudentId, type PortalFeaturesUser } from "../portal-features/service"
import { getActiveAssignmentForStudent } from "./student-transport-assignments.service"
import { getTrackingTripDetail, schoolLocalDateString } from "./transport-trips.service"

export async function getPortalTransportTracking(
  school: ResolvedSchool,
  user: PortalFeaturesUser,
  session: { selectedStudentId: string | null },
  query: { scheduleType?: "morning_pickup" | "afternoon_drop" },
) {
  if (user.role !== "student" && user.role !== "parent") {
    throw new ApiError(403, "FORBIDDEN", "You do not have access to student transport.")
  }
  const year = await getActiveAcademicYear(school.id)
  if (!year) {
    throw new ApiError(404, "NO_ACTIVE_YEAR", "No active academic year is set for this school.")
  }
  const studentId = contextStudentId(user, session)
  const assignmentPayload = await getActiveAssignmentForStudent(school, year.id, studentId, year.name)
  const assignment = assignmentPayload.assignment
  if (!assignment?.route?.id) {
    return { tracking: null }
  }

  const tripDate = schoolLocalDateString(school.timezone)
  const scheduleType = query.scheduleType ?? "morning_pickup"

  const [liveTrip] = await getDb()
    .select()
    .from(transportTrips)
    .where(
      and(
        eq(transportTrips.schoolId, school.id),
        eq(transportTrips.routeId, assignment.route.id),
        eq(transportTrips.tripDate, tripDate),
        inArray(transportTrips.status, ["active", "paused"]),
      ),
    )
    .orderBy(desc(transportTrips.updatedAt))
    .limit(1)

  if (!liveTrip || liveTrip.scheduleType !== scheduleType) {
    return {
      tracking: {
        assignment: assignmentPayload,
        trip: null,
        stops: [],
      },
    }
  }

  const detail = await getTrackingTripDetail(school, liveTrip.id)
  return {
    tracking: {
      timeZone: school.timezone,
      assignment: assignmentPayload,
      ...detail,
    },
  }
}