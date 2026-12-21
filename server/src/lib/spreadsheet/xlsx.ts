import ExcelJS from "exceljs"

import { neutralizeSpreadsheetCell } from "./csv"

export async function readXlsxFirstSheet(buffer: Buffer): Promise<{ headers: string[]; rows: Record<string, string>[] }> {
  const workbook = new ExcelJS.Workbook()
  await workbook.xlsx.load(buffer as unknown as ArrayBuffer)
  const sheet = workbook.worksheets[0]
  if (!sheet) {
    return { headers: [], rows: [] }
  }

  const headerRow = sheet.getRow(1)
  const headers: string[] = []
  headerRow.eachCell({ includeEmpty: false }, (cell, col) => {
    const text = cellValueToString(cell.value).trim()
    if (text) {
      headers[col - 1] = text
    }
  })
  const compactHeaders = headers.filter(Boolean)
  const normalizedHeaders = compactHeaders.length > 0 ? compactHeaders : headers.map((h, i) => h || `col_${i + 1}`)

  const rows: Record<string, string>[] = []
  sheet.eachRow((row, rowNumber) => {
    if (rowNumber === 1) {
      return
    }
    const record: Record<string, string> = {}
    let hasData = false
    normalizedHeaders.forEach((key, index) => {
      const cell = row.getCell(index + 1)
      const val = cellValueToString(cell.value).trim()
      record[key] = val
      if (val.length > 0) {
        hasData = true
      }
    })
    if (hasData) {
      rows.push(record)
    }
  })
  return { headers: normalizedHeaders, rows }
}

function cellValueToString(value: ExcelJS.CellValue): string {
  if (value == null) {
    return ""
  }
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
    return String(value)
  }
  if (value instanceof Date) {
    const d = value.getDate()
    const m = value.getMonth() + 1
    const y = value.getFullYear()
    return `${String(d).padStart(2, "0")}/${String(m).padStart(2, "0")}/${y}`
  }
  if (typeof value === "object" && "text" in value && typeof value.text === "string") {
    return value.text
  }
  if (typeof value === "object" && "result" in value) {
    return cellValueToString(value.result as ExcelJS.CellValue)
  }
  return String(value)
}

export async function writeXlsxWorkbook(
  sheetName: string,
  headers: string[],
  dataRows: string[][],
  options?: { instructions?: string[] },
): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook()
  if (options?.instructions?.length) {
    const inst = workbook.addWorksheet("Instructions")
    options.instructions.forEach((line, i) => {
      inst.getCell(i + 1, 1).value = line
    })
  }
  const sheet = workbook.addWorksheet(sheetName)
  sheet.addRow(headers)
  for (const row of dataRows) {
    sheet.addRow(row.map((c) => neutralizeSpreadsheetCell(c)))
  }
  const headerRow = sheet.getRow(1)
  headerRow.font = { bold: true }
  sheet.views = [{ state: "frozen", ySplit: 1 }]
  sheet.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: headers.length } }
  headers.forEach((_h, i) => {
    sheet.getColumn(i + 1).width = 18
  })
  const buffer = await workbook.xlsx.writeBuffer()
  return Buffer.from(buffer)
}

export function isXlsxBuffer(buffer: Buffer): boolean {
  return buffer.length >= 4 && buffer[0] === 0x50 && buffer[1] === 0x4b
}