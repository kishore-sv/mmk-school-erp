import { mobileApi } from "../api/client"
import type { TeacherClassesResponse } from "../../types/classes"

export async function fetchTeacherClasses(schoolCode: string, accessToken: string) {
  return mobileApi<TeacherClassesResponse>("/v1/mobile/portal/classes", {
    schoolCode,
    accessToken,
  })
}