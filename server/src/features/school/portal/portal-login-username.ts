import { and, eq, ne } from "drizzle-orm"

import type { Database } from "../../../db"
import { parentAccounts, schoolPortalLoginCounters, studentAccounts } from "../../../db/schema"
import { ApiError } from "../../platform/errors"

const USERNAME_PAD = 6

export function formatPortalLoginUsername(schoolCode: string, sequence: number) {
  return `${schoolCode.trim().toUpperCase()}-${String(sequence).padStart(USERNAME_PAD, "0")}`
}

type Tx = Pick<Database, "select" | "insert" | "update">

export async function allocatePortalLoginUsername(tx: Tx, schoolId: string, schoolCode: string) {
  const [row] = await tx
    .select()
    .from(schoolPortalLoginCounters)
    .where(eq(schoolPortalLoginCounters.schoolId, schoolId))
    .limit(1)

  let sequence: number
  if (!row) {
    sequence = 1
    await tx.insert(schoolPortalLoginCounters).values({ schoolId, nextNumber: 2 })
  } else {
    sequence = row.nextNumber
    await tx
      .update(schoolPortalLoginCounters)
      .set({ nextNumber: sequence + 1 })
      .where(eq(schoolPortalLoginCounters.schoolId, schoolId))
  }
  return formatPortalLoginUsername(schoolCode, sequence)
}

export async function assertPortalLoginUsernameAvailable(
  db: Tx,
  schoolId: string,
  loginUsername: string,
  exclude?: { studentId?: string; parentProfileId?: string },
) {
  const [studentConflict] = await db
    .select({ studentId: studentAccounts.studentId })
    .from(studentAccounts)
    .where(
      and(
        eq(studentAccounts.schoolId, schoolId),
        eq(studentAccounts.loginUsername, loginUsername),
        exclude?.studentId ? ne(studentAccounts.studentId, exclude.studentId) : undefined,
      ),
    )
    .limit(1)
  if (studentConflict) {
    throw new ApiError(409, "USERNAME_TAKEN", "That login username is already in use.")
  }

  const [parentConflict] = await db
    .select({ parentProfileId: parentAccounts.parentProfileId })
    .from(parentAccounts)
    .where(
      and(
        eq(parentAccounts.schoolId, schoolId),
        eq(parentAccounts.loginUsername, loginUsername),
        exclude?.parentProfileId ? ne(parentAccounts.parentProfileId, exclude.parentProfileId) : undefined,
      ),
    )
    .limit(1)
  if (parentConflict) {
    throw new ApiError(409, "USERNAME_TAKEN", "That login username is already in use.")
  }
}