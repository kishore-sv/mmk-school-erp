import { describe, expect, test } from "bun:test"

import {
  expoHrefToPortalPath,
  isPortalRouteEnabled,
  mobileLinkEnabled,
} from "./maps"

describe("expoHrefToPortalPath", () => {
  test("converts tab routes", () => {
    expect(expoHrefToPortalPath("/(parent)/(tabs)/fees")).toBe("/parent/fees")
    expect(expoHrefToPortalPath("/(teacher)/(tabs)/timetable")).toBe("/teacher/timetable")
  })

  test("converts stack routes", () => {
    expect(expoHrefToPortalPath("/(parent)/communication")).toBe("/parent/communication")
    expect(expoHrefToPortalPath("/(parent)/transport-routes")).toBe("/parent/transport-routes")
  })

  test("converts role home", () => {
    expect(expoHrefToPortalPath("/(parent)")).toBe("/parent")
  })
})

describe("isPortalRouteEnabled", () => {
  const enabled = new Set(["communication_chat", "attendance_management"])

  test("allows unmapped routes", () => {
    expect(isPortalRouteEnabled("parent", "/parent/profile", enabled, { ready: true })).toBe(true)
  })

  test("checks mapped feature keys", () => {
    expect(isPortalRouteEnabled("parent", "/parent/communication", enabled, { ready: true })).toBe(true)
    expect(isPortalRouteEnabled("parent", "/parent/attendance", enabled, { ready: true })).toBe(true)
    expect(isPortalRouteEnabled("parent", "/parent/fees", enabled, { ready: true })).toBe(false)
  })

  test("allows mapped routes until features are known", () => {
    expect(isPortalRouteEnabled("parent", "/parent/communication", enabled, { ready: false })).toBe(true)
    expect(isPortalRouteEnabled("parent", "/parent/communication", null, { ready: true })).toBe(true)
  })
})

describe("mobileLinkEnabled", () => {
  const enabled = new Set(["communication_chat"])

  test("maps expo hrefs to portal entitlements", () => {
    expect(mobileLinkEnabled("/(parent)/communication", "parent", enabled, { ready: true })).toBe(true)
    expect(mobileLinkEnabled("/(parent)/communication", "parent", new Set(), { ready: true })).toBe(false)
    expect(mobileLinkEnabled("/(parent)/profile", "parent", new Set(), { ready: true })).toBe(true)
  })
})

describe("mobile screens whose names differ from the web portal", () => {
  const core = new Set<string>()

  test("hides transport and teacher diary links when the school lacks them", () => {
    for (const role of ["teacher", "student", "parent"] as const) {
      expect(mobileLinkEnabled(`/(${role})/transport-routes`, role, core, { ready: true })).toBe(false)
      expect(mobileLinkEnabled(`/(${role})/transport-routes`, role, new Set(["transport_routes"]), { ready: true })).toBe(true)
    }
    expect(mobileLinkEnabled("/(teacher)/diary-homework", "teacher", core, { ready: true })).toBe(false)
    expect(mobileLinkEnabled("/(teacher)/diary-homework", "teacher", new Set(["homework"]), { ready: true })).toBe(true)
  })
})
