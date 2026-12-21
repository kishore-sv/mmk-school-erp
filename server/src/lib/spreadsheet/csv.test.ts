import { expect, test } from "bun:test"

import { neutralizeSpreadsheetCell, parseCsv } from "./csv"

test("neutralizes formula injection prefixes", () => {
  expect(neutralizeSpreadsheetCell("=1+1")).toBe("'=1+1")
  expect(neutralizeSpreadsheetCell("+919876543210")).toBe("'+919876543210")
})

test("parses simple csv rows", () => {
  const { headers, rows } = parseCsv("first_name,last_name\nAarav,Sharma\n")
  expect(headers).toEqual(["first_name", "last_name"])
  expect(rows[0]).toEqual({ first_name: "Aarav", last_name: "Sharma" })
})