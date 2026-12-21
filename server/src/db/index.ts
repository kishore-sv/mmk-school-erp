import { SQL } from "bun"
import { sql } from "drizzle-orm"
import { drizzle } from "drizzle-orm/bun-sql"

import { loadEnv } from "../config/env"
import * as schema from "./schema"
import { log } from "../utils/logger"

function openDatabase() {
  return drizzle(new SQL(loadEnv().POSTGRES_URL), { schema })
}

export type Database = ReturnType<typeof openDatabase>

/** Database handle or transaction passed to nested service calls. */
export type DbExecutor = Database | Parameters<Parameters<Database["transaction"]>[0]>[0]

let database: ReturnType<typeof openDatabase> | null = null

export function getDb() {
  if (!database) {
    database = openDatabase()
  }
  return database
}

export function resetDbForTests(): void {
  database = null
}

/** Drop the singleton client so the next query opens a fresh Postgres connection. */
export function resetDbConnection(): void {
  database = null
}

export async function checkDatabase(): Promise<boolean> {
  try {
    await getDb().execute(sql`select 1`)
    return true
  } catch (error) {
    log("warn", "database health check failed", {
      error: error instanceof Error ? error.name : "unknown",
    })
    return false
  }
}
