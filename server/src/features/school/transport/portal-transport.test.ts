import { expect, test } from "bun:test"

import { validateStopTimesInSequence } from "./transport-time"

test("portal responses rely on ordered stop validation from admin model", () => {
  const issue = validateStopTimesInSequence(
    [
      { sequence: 1, stopName: "A", arrivalTime: "07:00" },
      { sequence: 2, stopName: "B", arrivalTime: "07:15" },
    ],
    false,
  )
  expect(issue).toBeNull()
})