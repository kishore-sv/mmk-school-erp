import { expect, test } from "bun:test"

import { computeAdmissionsOpen } from "./admission-public.service"

test("computeAdmissionsOpen respects applications enabled toggle", () => {
  expect(
    computeAdmissionsOpen({
      applicationsEnabled: false,
      cycle: { status: "open", opensOn: null, closesOn: null },
      activeYear: null,
    }),
  ).toBe(false)
  expect(
    computeAdmissionsOpen({
      applicationsEnabled: true,
      cycle: { status: "open", opensOn: null, closesOn: null },
      activeYear: null,
    }),
  ).toBe(true)
})