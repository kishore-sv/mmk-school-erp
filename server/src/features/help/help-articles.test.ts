import { describe, expect, test } from "bun:test"

import { portalRoleToAudience } from "./help.types"

describe("help audiences", () => {
  test("maps portal roles", () => {
    expect(portalRoleToAudience("teacher")).toBe("portal_teacher")
    expect(portalRoleToAudience("student")).toBe("portal_student")
    expect(portalRoleToAudience("parent")).toBe("portal_parent")
  })
})