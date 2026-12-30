import { mobileApi } from "../api/client"
import { setCachedSchoolFeatures } from "../../lib/school-features"

export async function fetchSchoolFeatures() {
  const payload = await mobileApi<{ revision: number; enabledKeys: string[] }>("/v1/mobile/portal/features")
  setCachedSchoolFeatures(payload)
  return payload
}