import * as SecureStore from "expo-secure-store"
import { Image } from "expo-image"

import type { PortalUser, PublicSchool } from "../../types/portal"
import { resolveAssetUrl } from "../../utils/resolve-asset-url"

const KEY = "mmk_school_brand"

let memoryBrand: PublicSchool | null = null

export function schoolBrandFromUser(user: PortalUser): PublicSchool {
  return {
    schoolCode: user.schoolCode.toLowerCase(),
    name: user.schoolName,
    logoUrl: user.schoolLogoUrl,
    status: "active",
  }
}

export async function saveSchoolBrand(school: PublicSchool): Promise<void> {
  const normalized: PublicSchool = {
    ...school,
    schoolCode: school.schoolCode.trim().toLowerCase(),
  }
  memoryBrand = normalized
  await SecureStore.setItemAsync(KEY, JSON.stringify(normalized))
}

export async function loadSchoolBrand(): Promise<PublicSchool | null> {
  if (memoryBrand) {
    return memoryBrand
  }
  const raw = await SecureStore.getItemAsync(KEY)
  if (!raw) {
    return null
  }
  try {
    const parsed = JSON.parse(raw) as PublicSchool
    if (!parsed.schoolCode?.trim()) {
      return null
    }
    memoryBrand = {
      ...parsed,
      schoolCode: parsed.schoolCode.trim().toLowerCase(),
    }
    return memoryBrand
  } catch {
    await SecureStore.deleteItemAsync(KEY)
    return null
  }
}

export function prefetchSchoolLogo(logoUrl: string | null | undefined): void {
  const uri = resolveAssetUrl(logoUrl ?? null)
  if (uri) {
    void Image.prefetch(uri)
  }
}