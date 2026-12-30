import { describe, expect, test } from "bun:test"

import { ApiError } from "../platform/errors"
import { tutorialVideoObjectKey } from "./help-tutorial-media.service"

describe("tutorialVideoObjectKey", () => {
  test("accepts mp4 filenames", () => {
    expect(tutorialVideoObjectKey("01-school-profile.mp4")).toBe("help-videos/01-school-profile.mp4")
  })

  test("rejects invalid names", () => {
    expect(() => tutorialVideoObjectKey("../secrets.mp4")).toThrow(ApiError)
  })
})