import { expect, test } from "bun:test"

import { resolveAdmissionDomainTxt } from "./admission-domain-dns"

test("resolveAdmissionDomainTxt reads public TXT for mmkerp verify host", async () => {
  const records = await resolveAdmissionDomainTxt("_mmk-admissions-verify.demo.admissions.mmkerp.com")
  const flat = records.map((parts) => parts.join(""))
  expect(flat.some((value) => value.startsWith("mmk-verify="))).toBe(true)
})