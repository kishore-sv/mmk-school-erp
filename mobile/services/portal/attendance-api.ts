import { mobileApi } from "../api/client"
import {
  normalizeClassTeacherRegister,
  normalizeClassTeacherSections,
  normalizePortalAttendanceMonth,
} from "../../lib/normalize-portal-payloads"
import type {
  ClassTeacherRegisterResponse,
  ClassTeacherSectionsResponse,
  PortalAttendanceMonth,
} from "../../types/attendance"
import type { AttendanceRecordStatus } from "../../types/attendance"

export async function fetchPortalAttendanceMonth(
  schoolCode: string,
  accessToken: string,
  year: number,
  month: number,
) {
  const qs = new URLSearchParams({ year: String(year), month: String(month) })
  const payload = await mobileApi<PortalAttendanceMonth>(`/v1/mobile/portal/attendance/month?${qs}`, {
    schoolCode,
    accessToken,
  })
  return normalizePortalAttendanceMonth(payload)
}

export async function fetchClassTeacherSections(schoolCode: string, accessToken: string) {
  const payload = await mobileApi<ClassTeacherSectionsResponse>("/v1/mobile/portal/attendance/class-teacher/sections", {
    schoolCode,
    accessToken,
  })
  return normalizeClassTeacherSections(payload)
}

export async function fetchClassTeacherRegister(
  schoolCode: string,
  accessToken: string,
  sectionId: string,
  date: string,
) {
  const qs = new URLSearchParams({ sectionId, date })
  const payload = await mobileApi<ClassTeacherRegisterResponse>(`/v1/mobile/portal/attendance/class-teacher/register?${qs}`, {
    schoolCode,
    accessToken,
  })
  return normalizeClassTeacherRegister(payload)
}

export async function saveClassTeacherRegister(
  schoolCode: string,
  accessToken: string,
  body: {
    academicYearId: string
    sectionId: string
    date: string
    records: Array<{ enrollmentId: string; status: AttendanceRecordStatus }>
  },
) {
  const payload = await mobileApi<ClassTeacherRegisterResponse>("/v1/mobile/portal/attendance/class-teacher/register", {
    method: "PUT",
    schoolCode,
    accessToken,
    body: JSON.stringify(body),
  })
  return normalizeClassTeacherRegister(payload)
}

export async function submitClassTeacherRegister(
  schoolCode: string,
  accessToken: string,
  body: { academicYearId: string; sectionId: string; date: string },
) {
  const payload = await mobileApi<ClassTeacherRegisterResponse>("/v1/mobile/portal/attendance/class-teacher/register/submit", {
    method: "POST",
    schoolCode,
    accessToken,
    body: JSON.stringify(body),
  })
  return normalizeClassTeacherRegister(payload)
}