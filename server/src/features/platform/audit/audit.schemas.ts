import { z } from "zod"

export const platformAuditListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(25),
  action: z.string().trim().max(120).optional(),
  entityType: z.string().trim().max(80).optional(),
  q: z.string().trim().max(120).optional(),
})

export type PlatformAuditListQuery = z.infer<typeof platformAuditListQuerySchema>