import { z } from "zod"

export const updateSchoolFeaturesSchema = z.object({
  featureKeys: z.array(z.string().min(1)).min(1),
  reason: z.string().trim().max(2000).optional(),
})

export const schoolCreateFeatureKeysSchema = z.array(z.string().min(1)).optional()