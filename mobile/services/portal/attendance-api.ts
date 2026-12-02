import { mobileApi } from "../api/client"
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
  return mobileApi<PortalAttendanceMonth>(`/v1/mobile/portal/attendance/month?${qs}`, {
    schoolCode,
    accessToken,
  })
}

export async function fetchClassTeacherSections(schoolCode: string, accessToken: string) {
  return mobileApi<ClassTeacherSectionsResponse>("/v1/mobile/portal/attendance/class-teacher/sections", {
    schoolCode,
    accessToken,
  })
}

export async function fetchClassTeacherRegister(
  schoolCode: string,
  accessToken: string,
  sectionId: string,
  date: string,
) {
  const qs = new URLSearchParams({ sectionId, date })
  return mobileApi<ClassTeacherRegisterResponse>(`/v1/mobile/portal/attendance/class-teacher/register?${qs}`, {
    schoolCode,
    accessToken,
  })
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
  return mobileApi<ClassTeacherRegisterResponse>("/v1/mobile/portal/attendance/class-teacher/register", {
    method: "PUT",
    schoolCode,
    accessToken,
    body: JSON.stringify(body),
  })
}

export async function submitClassTeacherRegister(
  schoolCode: string,
  accessToken: string,
  body: { academicYearId: string; sectionId: string; date: string },
) {
  return mobileApi<ClassTeacherRegisterResponse>("/v1/mobile/portal/attendance/class-teacher/register/submit", {
    method: "POST",
    schoolCode,
    accessToken,
    body: JSON.stringify(body),
  })
}