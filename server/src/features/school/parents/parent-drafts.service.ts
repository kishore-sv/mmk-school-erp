import { and, eq } from "drizzle-orm"

import { getDb } from "../../../db"
import { parentRegistrationDrafts } from "../../../db/schema"
import type { ResolvedSchool } from "../../../middleware/tenant-host"
import { ApiError } from "../../platform/errors"
import type { ParentDraftPayload } from "./parents.schemas"

const DRAFT_TTL_MS = 14 * 24 * 60 * 60 * 1000

export async function getOrCreateDraft(school: ResolvedSchool, adminId: string) {
  const db = getDb()
  const [existing] = await db
    .select()
    .from(parentRegistrationDrafts)
    .where(
      and(
        eq(parentRegistrationDrafts.schoolId, school.id),
        eq(parentRegistrationDrafts.adminAccountId, adminId),
        eq(parentRegistrationDrafts.status, "draft"),
      ),
    )
    .limit(1)
  if (existing) {
    if (existing.expiresAt.getTime() <= Date.now()) {
      await db
        .update(parentRegistrationDrafts)
        .set({ status: "discarded", updatedAt: new Date() })
        .where(eq(parentRegistrationDrafts.id, existing.id))
    } else {
      return {
        id: existing.id,
        payload: existing.payload as ParentDraftPayload,
        updatedAt: existing.updatedAt.toISOString(),
        expiresAt: existing.expiresAt.toISOString(),
      }
    }
  }
  const expiresAt = new Date(Date.now() + DRAFT_TTL_MS)
  const [created] = await db
    .insert(parentRegistrationDrafts)
    .values({
      schoolId: school.id,
      adminAccountId: adminId,
      payload: {},
      expiresAt,
    })
    .returning()
  if (!created) {
    throw new ApiError(500, "INTERNAL_ERROR", "The draft could not be created.")
  }
  return {
    id: created.id,
    payload: created.payload as ParentDraftPayload,
    updatedAt: created.updatedAt.toISOString(),
    expiresAt: created.expiresAt.toISOString(),
  }
}

export async function saveDraft(school: ResolvedSchool, adminId: string, draftId: string, payload: ParentDraftPayload) {
  const db = getDb()
  const [row] = await db
    .select()
    .from(parentRegistrationDrafts)
    .where(
      and(
        eq(parentRegistrationDrafts.id, draftId),
        eq(parentRegistrationDrafts.schoolId, school.id),
        eq(parentRegistrationDrafts.adminAccountId, adminId),
        eq(parentRegistrationDrafts.status, "draft"),
      ),
    )
    .limit(1)
  if (!row) {
    throw new ApiError(404, "NOT_FOUND", "The draft was not found.")
  }
  const [updated] = await db
    .update(parentRegistrationDrafts)
    .set({ payload, updatedAt: new Date(), expiresAt: new Date(Date.now() + DRAFT_TTL_MS) })
    .where(eq(parentRegistrationDrafts.id, draftId))
    .returning()
  if (!updated) {
    throw new ApiError(500, "INTERNAL_ERROR", "The draft could not be saved.")
  }
  return {
    id: updated.id,
    payload: updated.payload as ParentDraftPayload,
    updatedAt: updated.updatedAt.toISOString(),
    expiresAt: updated.expiresAt.toISOString(),
  }
}

export async function discardDraft(school: ResolvedSchool, adminId: string, draftId: string) {
  await getDb()
    .update(parentRegistrationDrafts)
    .set({ status: "discarded", updatedAt: new Date() })
    .where(
      and(
        eq(parentRegistrationDrafts.id, draftId),
        eq(parentRegistrationDrafts.schoolId, school.id),
        eq(parentRegistrationDrafts.adminAccountId, adminId),
        eq(parentRegistrationDrafts.status, "draft"),
      ),
    )
}

export async function markDraftSubmitted(schoolId: string, draftId: string, submittedParentId: string) {
  await getDb()
    .update(parentRegistrationDrafts)
    .set({
      status: "submitted",
      payload: { submittedParentId },
      updatedAt: new Date(),
    })
    .where(and(eq(parentRegistrationDrafts.id, draftId), eq(parentRegistrationDrafts.schoolId, schoolId)))
}