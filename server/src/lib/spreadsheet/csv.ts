/** Minimal UTF-8 CSV parse/write with BOM and formula-injection protection. */

export function neutralizeSpreadsheetCell(value: string): string {
  const trimmed = value.trimStart()
  if (trimmed.length === 0) {
    return value
  }
  const first = trimmed[0]
  if (first === "=" || first === "+" || first === "-" || first === "@") {
    return `'${value}`
  }
  return value
}

function escapeCsvField(value: string): string {
  const neutral = neutralizeSpreadsheetCell(value)
  if (/[",\n\r]/.test(neutral)) {
    return `"${neutral.replace(/"/g, '""')}"`
  }
  return neutral
}

export function formatCsvRow(cells: string[]): string {
  return cells.map((c) => escapeCsvField(c ?? "")).join(",")
}

export function csvWithBom(rows: string[][]): Buffer {
  const body = rows.map((r) => formatCsvRow(r)).join("\r\n")
  return Buffer.from(`\uFEFF${body}\r\n`, "utf8")
}

export function parseCsv(text: string): { headers: string[]; rows: Record<string, string>[] } {
  const normalized = text.replace(/^\uFEFF/, "")
  const lines: string[] = []
  let current = ""
  let inQuotes = false
  for (let i = 0; i < normalized.length; i++) {
    const ch = normalized[i]!
    if (inQuotes) {
      if (ch === '"') {
        if (normalized[i + 1] === '"') {
          current += '"'
          i++
        } else {
          inQuotes = false
        }
      } else {
        current += ch
      }
      continue
    }
    if (ch === '"') {
      inQuotes = true
      continue
    }
    if (ch === "\n") {
      lines.push(current)
      current = ""
      continue
    }
    if (ch === "\r") {
      continue
    }
    current += ch
  }
  if (current.length > 0) {
    lines.push(current)
  }

  const nonEmpty = lines.filter((line) => line.trim().length > 0)
  if (nonEmpty.length === 0) {
    return { headers: [], rows: [] }
  }

  const parseLine = (line: string): string[] => {
    const cells: string[] = []
    let cell = ""
    let quoted = false
    for (let i = 0; i < line.length; i++) {
      const ch = line[i]!
      if (quoted) {
        if (ch === '"') {
          if (line[i + 1] === '"') {
            cell += '"'
            i++
          } else {
            quoted = false
          }
        } else {
          cell += ch
        }
        continue
      }
      if (ch === '"') {
        quoted = true
        continue
      }
      if (ch === ",") {
        cells.push(cell)
        cell = ""
        continue
      }
      cell += ch
    }
    cells.push(cell)
    return cells
  }

  const headers = parseLine(nonEmpty[0]!).map((h) => h.trim())
  const rows: Record<string, string>[] = []
  for (let lineIndex = 1; lineIndex < nonEmpty.length; lineIndex++) {
    const cells = parseLine(nonEmpty[lineIndex]!)
    const row: Record<string, string> = {}
    let hasData = false
    for (let c = 0; c < headers.length; c++) {
      const key = headers[c]!
      const val = (cells[c] ?? "").trim()
      row[key] = val
      if (val.length > 0) {
        hasData = true
      }
    }
    if (hasData) {
      rows.push(row)
    }
  }
  return { headers, rows }
}