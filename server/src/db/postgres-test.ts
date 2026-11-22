/**
 * Keeps integration tests off the development database. `platform.test.ts` truncates
 * data between cases; never run that against `schoolerp`.
 */
export function resolveTestPostgresUrl(source: NodeJS.ProcessEnv = process.env): string {
  const explicit = source.POSTGRES_TEST_URL?.trim()
  if (explicit) {
    return explicit
  }
  const base = source.POSTGRES_URL?.trim() ?? ""
  if (!base) {
    throw new Error("POSTGRES_URL is required to derive a test database URL.")
  }
  const url = new URL(base.replace(/^postgresql:/, "postgres:"))
  const current = decodeURIComponent(url.pathname.replace(/^\//, "") || "schoolerp")
  if (current.endsWith("_test")) {
    return base
  }
  url.pathname = `/${encodeURIComponent(`${current}_test`)}`
  return url.toString().replace(/^postgres:/, "postgresql:")
}

export function databaseNameFromUrl(connectionUrl: string): string {
  const url = new URL(connectionUrl.replace(/^postgresql:/, "postgres:"))
  return decodeURIComponent(url.pathname.replace(/^\//, "") || "")
}

export function assertSafeToTruncate(connectionUrl: string): void {
  const name = databaseNameFromUrl(connectionUrl)
  if (name.endsWith("_test")) {
    return
  }
  throw new Error(
    `Refusing to truncate PostgreSQL database "${name}". Tests must use POSTGRES_TEST_URL or a database name ending in _test.`,
  )
}

function adminPostgresUrl(connectionUrl: string): string {
  const url = new URL(connectionUrl.replace(/^postgresql:/, "postgres:"))
  url.pathname = "/postgres"
  return url.toString()
}

/** Creates the target database if it does not exist (connects via the cluster `postgres` DB). */
export async function ensurePostgresDatabase(connectionUrl: string): Promise<void> {
  const dbName = databaseNameFromUrl(connectionUrl)
  if (!/^[a-zA-Z0-9_]+$/.test(dbName)) {
    throw new Error(`Unsupported database name for test setup: ${dbName}`)
  }
  const { SQL } = await import("bun")
  const admin = new SQL(adminPostgresUrl(connectionUrl))
  try {
    const rows = (await admin`select 1 from pg_database where datname = ${dbName}`) as { "?column?": number }[]
    if (rows.length > 0) {
      return
    }
    await admin.unsafe(`create database ${dbName}`)
  } finally {
    admin.close()
  }
}