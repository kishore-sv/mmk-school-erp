import { expect, test } from "bun:test"

import { apiRouteRequirement } from "./api-route-permissions"
import { assertApiAuthorized, type EffectivePermissions } from "./authorization.service"

function permissions(pages: Record<string, { read: boolean; write: boolean }>): EffectivePermissions {
  return {
    isSuperAdmin: false,
    roleId: "role-1",
    roleName: "Test",
    revision: 1,
    pages,
    actions: new Set(),
  }
}

test("finance admin can read academic years via fee.collections delegate", () => {
  const requirement = apiRouteRequirement("/academic-years", "GET")
  expect(requirement?.readAlsoGrantedBy).toContain("fee.collections")
  expect(() =>
    assertApiAuthorized(
      permissions({ "fee.collections": { read: true, write: false } }),
      requirement,
    ),
  ).not.toThrow()
})

test("finance admin cannot write academic years without school setup permission", () => {
  const requirement = apiRouteRequirement("/academic-years", "POST")
  expect(() =>
    assertApiAuthorized(
      permissions({ "fee.collections": { read: true, write: true } }),
      requirement,
    ),
  ).toThrow()
})

test("collections-only admin can read grades and sections delegates", () => {
  const gradesReq = apiRouteRequirement("/grades", "GET")
  const sectionsReq = apiRouteRequirement("/sections", "GET")
  const perms = permissions({ "fee.collections": { read: true, write: false } })
  expect(() => assertApiAuthorized(perms, gradesReq)).not.toThrow()
  expect(() => assertApiAuthorized(perms, sectionsReq)).not.toThrow()
})

test("report catalogue read can access analytics overview", () => {
  const requirement = apiRouteRequirement("/analytics/overview", "GET")
  expect(requirement?.resource).toBe("reports.analytics")
  expect(requirement?.readAlsoGrantedBy).toContain("reports.catalogue")
  expect(() =>
    assertApiAuthorized(permissions({ "reports.catalogue": { read: true, write: false } }), requirement),
  ).not.toThrow()
})