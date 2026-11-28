import { describe, expect, test } from "bun:test"

import { formatPortalLoginUsername } from "./portal-login-username"

describe("formatPortalLoginUsername", () => {
  test("uses school code and zero-padded sequence", () => {
    expect(formatPortalLoginUsername("GW", 1)).toBe("GW-000001")
    expect(formatPortalLoginUsername("vphs", 241)).toBe("VPHS-000241")
  })
})