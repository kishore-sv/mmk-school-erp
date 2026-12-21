import { ApiError } from "../../features/platform/errors"

import { parseCsv } from "./csv"
import { isXlsxBuffer, readXlsxFirstSheet } from "./xlsx"

export const IMPORT_MAX_BYTES = 5 * 1024 * 1024
export const IMPORT_MAX_ROWS = 1000

export async function parseSpreadsheetUpload(
  buffer: Buffer,
  filename: string,
  mimeType: string | undefined,
): Promise<{ headers: string[]; rows: Record<string, string>[] }> {
  const lower = filename.toLowerCase()
  const isCsv = lower.endsWith(".csv")
  const isXlsx = lower.endsWith(".xlsx")

  if (!isCsv && !isXlsx) {
    throw new ApiError(400, "VALIDATION_ERROR", "Upload a .csv or .xlsx file.")
  }
  if (buffer.length > IMPORT_MAX_BYTES) {
    throw new ApiError(400, "VALIDATION_ERROR", "The file exceeds the 5 MB upload limit.")
  }

  if (isXlsx) {
    if (!isXlsxBuffer(buffer)) {
      throw new ApiError(400, "VALIDATION_ERROR", "The Excel file is invalid or corrupted.")
    }
    if (mimeType && mimeType !== "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet") {
      // allow octet-stream from some browsers
      if (!mimeType.includes("spreadsheet") && mimeType !== "application/octet-stream") {
        throw new ApiError(400, "VALIDATION_ERROR", "The file type is not supported.")
      }
    }
    const parsed = await readXlsxFirstSheet(buffer)
    assertRowLimit(parsed.rows.length)
    return parsed
  }

  if (buffer.includes(0)) {
    throw new ApiError(400, "VALIDATION_ERROR", "The CSV file contains invalid binary data.")
  }
  const text = buffer.toString("utf8")
  const parsed = parseCsv(text)
  assertRowLimit(parsed.rows.length)
  return parsed
}

function assertRowLimit(count: number) {
  if (count > IMPORT_MAX_ROWS) {
    throw new ApiError(400, "VALIDATION_ERROR", `Imports are limited to ${IMPORT_MAX_ROWS} rows per file.`)
  }
}