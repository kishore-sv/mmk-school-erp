import { expect, test } from "bun:test"

import { ADMIN_EMAIL_JOB_TYPE } from "./admin-email.constants"
import { htmlToPlainText, sanitizeEmailHtml } from "./html-sanitize"

test("sanitizes unsafe html in composed emails", () => {
  const dirty = '<p>Hello</p><script>alert(1)</script><a href="https://mmkerp.com">Link</a>'
  const clean = sanitizeEmailHtml(dirty)
  expect(clean).not.toContain("<script>")
  expect(clean).toContain("Hello")
  expect(htmlToPlainText(dirty)).toContain("Hello")
})

test("admin composed job type is stable", () => {
  expect(ADMIN_EMAIL_JOB_TYPE).toBe("communication.admin_composed")
})