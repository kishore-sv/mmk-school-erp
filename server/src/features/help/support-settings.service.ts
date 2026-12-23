import { eq } from "drizzle-orm"

import { getDb } from "../../db"
import { schoolPortalSupportSettings } from "../../db/schema"
import type { ResolvedSchool } from "../../middleware/tenant-host"
import { ApiError } from "../platform/errors"
import { insertSchoolAudit } from "../school/audit"
import type { SupportSettingsUpdate } from "./support-settings.schemas"
import type { PublicSupportContact } from "./help.types"

function blankToNull(value: string | undefined): string | null {
  const trimmed = value?.trim() ?? ""
  return trimmed.length > 0 ? trimmed : null
}

type SettingsRow = typeof schoolPortalSupportSettings.$inferSelect

function rowToAdminDto(row: SettingsRow | undefined) {
  return {
    supportEmail: row?.supportEmail ?? "",
    supportPhone: row?.supportPhone ?? "",
    emailEnabled: row?.emailEnabled ?? false,
    phoneEnabled: row?.phoneEnabled ?? false,
    supportAvailability: row?.supportAvailability ?? "",
    supportMessage: row?.supportMessage ?? "",
    updatedAt: row?.updatedAt?.toISOString() ?? null,
  }
}

export function toPublicSupportContact(row: SettingsRow | undefined): PublicSupportContact {
  const contact: PublicSupportContact = {}
  if (row?.emailEnabled && row.supportEmail?.trim()) {
    contact.email = row.supportEmail.trim()
  }
  if (row?.phoneEnabled && row.supportPhone?.trim()) {
    contact.phone = row.supportPhone.trim()
  }
  const availability = row?.supportAvailability?.trim()
  if (availability) {
    contact.availability = availability
  }
  const message = row?.supportMessage?.trim()
  if (message) {
    contact.message = message
  }
  return contact
}

export function hasPublicSupportContact(contact: PublicSupportContact): boolean {
  return Boolean(contact.email || contact.phone)
}

async function getRow(schoolId: string) {
  const [row] = await getDb()
    .select()
    .from(schoolPortalSupportSettings)
    .where(eq(schoolPortalSupportSettings.schoolId, schoolId))
    .limit(1)
  return row
}

export async function getSupportSettingsForAdmin(school: ResolvedSchool) {
  const row = await getRow(school.id)
  return rowToAdminDto(row)
}

export async function getPublicSupportContactForSchool(schoolId: string) {
  const row = await getRow(schoolId)
  return toPublicSupportContact(row)
}

export async function updateSupportSettings(
  school: ResolvedSchool,
  actorAdminId: string,
  body: SupportSettingsUpdate,
  meta: { ipAddress: string | null; userAgent: string | null; correlationId: string | null },
) {
  const beforeRow = await getRow(school.id)
  const before = rowToAdminDto(beforeRow)

  const patch = {
    supportEmail: blankToNull(body.supportEmail),
    supportPhone: blankToNull(body.supportPhone),
    emailEnabled: body.emailEnabled,
    phoneEnabled: body.phoneEnabled,
    supportAvailability: blankToNull(body.supportAvailability),
    supportMessage: blankToNull(body.supportMessage),
    updatedBy: actorAdminId,
    updatedAt: new Date(),
  }

  if (!beforeRow) {
    await getDb().insert(schoolPortalSupportSettings).values({
      schoolId: school.id,
      ...patch,
    })
  } else {
    await getDb()
      .update(schoolPortalSupportSettings)
      .set(patch)
      .where(eq(schoolPortalSupportSettings.schoolId, school.id))
  }

  const after = rowToAdminDto(await getRow(school.id))
  await insertSchoolAudit(getDb(), {
    schoolId: school.id,
    actorAdminId,
    action: "school.help_support_settings_updated",
    entityType: "school_portal_support_settings",
    entityId: school.id,
    beforeData: before,
    afterData: after,
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
    correlationId: meta.correlationId,
  })

  return after
}

export async function assertSchoolCanReadSupportSettings(schoolId: string, requestSchoolId: string) {
  if (schoolId !== requestSchoolId) {
    throw new ApiError(404, "NOT_FOUND", "Not found.")
  }
}