import { expect, test } from "bun:test"
import type { IncomingMessage } from "node:http"

import { hostLooksValid, tenantHostFromSocketHandshake } from "./socket-auth"

function fakeHandshake(headers: Record<string, string | string[] | undefined>): IncomingMessage {
  return { headers } as IncomingMessage
}

test("socket tenant host falls back to Origin when proxied Host is local API", () => {
  const request = fakeHandshake({
    host: "127.0.0.1:4000",
    origin: "http://bharath-school.localhost:3002",
  })
  expect(tenantHostFromSocketHandshake(request)).toBe("bharath-school.localhost:3002")
})

test("hostLooksValid accepts portal app when Origin is tenant subdomain", () => {
  const request = fakeHandshake({
    host: "127.0.0.1:4000",
    origin: "http://bharath-school.localhost:3002",
  })
  expect(hostLooksValid(request, "portal")).toBe(true)
})

test("hostLooksValid accepts school admin when Origin matches admin host", () => {
  const request = fakeHandshake({
    host: "127.0.0.1:4000",
    origin: "http://bharath-school.localhost:3001",
  })
  expect(hostLooksValid(request, "school_admin")).toBe(true)
})