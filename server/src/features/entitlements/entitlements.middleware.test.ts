import { describe, expect, test } from "bun:test"

import { featureKeyForRequest } from "./api-route-features"

describe("api-route-features", () => {
  test("chat routes require communication_chat", () => {
    expect(featureKeyForRequest("/realtime/chat/conversations", "portal")).toBe("communication_chat")
  })

  test("auth routes are not gated", () => {
    expect(featureKeyForRequest("/auth/me", "school_admin")).toBeNull()
    expect(featureKeyForRequest("/portal/auth/me", "portal")).toBeNull()
  })

  test("admission public website route", () => {
    expect(featureKeyForRequest("/website", "admission_public")).toBe("public_website")
  })

  test("timetable school admin", () => {
    expect(featureKeyForRequest("/timetable/rooms", "school_admin")).toBe("timetable_rooms")
  })
})