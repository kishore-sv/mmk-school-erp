import { z } from "zod"

import { portalSeoSchema } from "../admissions/admission-portal-builder.schemas"

export const portalPublicSettingsUpdateSchema = z.object({
  portalIntro: z.string().trim().max(2000).optional().or(z.literal("")),
  seo: portalSeoSchema.partial().optional(),
})

export type PortalPublicSettingsUpdate = z.infer<typeof portalPublicSettingsUpdateSchema>