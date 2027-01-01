import type { DriverAssignmentResponse, DriverPortalUser } from "@/services/driver/types"

/** Prefer assignment driver photo (refreshed with dashboard) then `/auth/me` user. */
export function driverProfilePhotoUrl(
  assignmentData: DriverAssignmentResponse | null | undefined,
  user: DriverPortalUser | null | undefined,
): string | null | undefined {
  return assignmentData?.driver?.profilePhotoUrl ?? user?.profilePhotoUrl
}