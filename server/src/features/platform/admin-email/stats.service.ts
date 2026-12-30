import { eq, sql } from "drizzle-orm"

import { getDb } from "../../../db"
import { adminComposedEmails } from "../../../db/schema"

export async function getEmailCentreStats() {
  const rows = await getDb()
    .select({
      status: adminComposedEmails.status,
      count: sql<number>`count(*)::int`,
    })
    .from(adminComposedEmails)
    .groupBy(adminComposedEmails.status)

  let total = 0
  let delivered = 0
  let pending = 0
  let failed = 0

  for (const row of rows) {
    total += row.count
    if (row.status === "delivered") {
      delivered += row.count
    }
    if (row.status === "queued" || row.status === "processing" || row.status === "sent") {
      pending += row.count
    }
    if (
      row.status === "failed" ||
      row.status === "dead" ||
      row.status === "bounced" ||
      row.status === "complained"
    ) {
      failed += row.count
    }
  }

  return { total, delivered, pending, failed }
}