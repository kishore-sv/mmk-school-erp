import { readMigrationFiles } from "drizzle-orm/migrator"
import { sql } from "drizzle-orm"

import { loadEnv } from "../config/env"
import { getDb } from "./index"

loadEnv()

const migrationsFolder = "./src/db/migrations"
const migrationsSchema = "drizzle"
const migrationsTable = "__drizzle_migrations"
const db = getDb()

await db.execute(sql.raw(`CREATE SCHEMA IF NOT EXISTS "${migrationsSchema}"`))
await db.execute(
  sql.raw(`
    CREATE TABLE IF NOT EXISTS "${migrationsSchema}"."${migrationsTable}" (
      id SERIAL PRIMARY KEY,
      hash text NOT NULL,
      created_at bigint
    )
  `),
)

const applied = await db.execute<{ created_at: number }>(
  sql.raw(
    `select created_at from "${migrationsSchema}"."${migrationsTable}" order by created_at desc limit 1`,
  ),
)
const lastApplied =
  applied.length > 0 && applied[0]?.created_at != null ? Number(applied[0].created_at) : null

const migrations = readMigrationFiles({ migrationsFolder })

for (const migration of migrations) {
  if (lastApplied != null && lastApplied >= migration.folderMillis) {
    continue
  }
  await db.transaction(async (tx) => {
    for (const statement of migration.sql) {
      const trimmed = statement.trim()
      if (!trimmed) {
        continue
      }
      await tx.execute(sql.raw(trimmed))
    }
    await tx.execute(
      sql`insert into ${sql.identifier(migrationsSchema)}.${sql.identifier(migrationsTable)} ("hash", "created_at") values(${migration.hash}, ${migration.folderMillis})`,
    )
  })
}

const { seedHelpArticles } = await import("./seed-help-articles")
await seedHelpArticles(db)

const { seedProductFeatures, backfillSchoolFeatureEntitlements } = await import("./seed-product-features")
const keyToId = await seedProductFeatures(db)
await backfillSchoolFeatureEntitlements(db, keyToId)

console.log("Migrations applied.")