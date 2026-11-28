import { expect, test } from "bun:test"

import { initialParentPasswordPlaintextFromChildDob } from "./parent-credentials"

test("parent initial password uses first linked child DOB as DDMMYYYY", () => {
  expect(initialParentPasswordPlaintextFromChildDob("2018-06-15")).toBe("15062018")
})