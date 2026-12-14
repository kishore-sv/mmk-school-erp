import { boolean, jsonb, pgTable, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core"

import { schools } from "./platform"

export const schoolPortalPublicSettings = pgTable("school_portal_public_settings", {
  schoolId: uuid("school_id")
    .primaryKey()
    .references(() => schools.id, { onDelete: "cascade" }),
  portalIntro: text("portal_intro"),
  seo: jsonb("seo").notNull().default({}),
  seoUpdatedAt: timestamp("seo_updated_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
})

export const schoolPortalCustomDomains = pgTable(
  "school_portal_custom_domains",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    schoolId: uuid("school_id")
      .notNull()
      .references(() => schools.id, { onDelete: "cascade" }),
    hostname: text("hostname").notNull(),
    verificationToken: text("verification_token"),
    dnsRecordType: text("dns_record_type").notNull().default("TXT"),
    dnsHost: text("dns_host"),
    dnsValue: text("dns_value"),
    verificationStatus: text("verification_status").notNull().default("pending"),
    sslStatus: text("ssl_status").notNull().default("pending_manual"),
    verifiedAt: timestamp("verified_at", { withTimezone: true }),
    isPrimary: boolean("is_primary").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex("school_portal_custom_domains_hostname").on(table.hostname)],
)