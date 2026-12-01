import { expect, test } from "bun:test"

import type { Env } from "../config/env"
import { isAllowedBrowserOrigin } from "./origins"

const baseEnv = {
  CORS_ORIGINS: "http://localhost:3002",
  SCHOOL_ADMIN_LOCAL_BASE_DOMAIN: "localhost",
  SCHOOL_PORTAL_LOCAL_BASE_DOMAIN: "localhost",
  SCHOOL_ADMIN_PRODUCTION_BASE_DOMAIN: "admin.mmkerp.com",
  SCHOOL_PORTAL_PRODUCTION_BASE_DOMAIN: "mmkerp.com",
  SCHOOL_ADMIN_LOCAL_PORT: 3001,
  SCHOOL_PORTAL_LOCAL_PORT: 3002,
} as unknown as Env

test("tenant portal subdomain origin is allowed for socket and api cors", () => {
  expect(isAllowedBrowserOrigin("http://bharath-school.localhost:3002", baseEnv)).toBe(true)
  expect(isAllowedBrowserOrigin("http://localhost:3002", baseEnv)).toBe(true)
})

test("unrelated origins are rejected", () => {
  expect(isAllowedBrowserOrigin("http://evil.example:3002", baseEnv)).toBe(false)
})