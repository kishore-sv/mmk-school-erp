import { describe, expect, test } from "bun:test"

import { pageKeyForPath } from "./portal-public.service"

describe("portal public SEO paths", () => {
  test("maps known public login routes", () => {
    expect(pageKeyForPath("/")).toBe("home")
    expect(pageKeyForPath("/parent/login")).toBe("parentLogin")
    expect(pageKeyForPath("/student/login")).toBe("studentLogin")
    expect(pageKeyForPath("/teacher/login")).toBe("teacherLogin")
    expect(pageKeyForPath("/parent/dashboard")).toBeNull()
  })
})