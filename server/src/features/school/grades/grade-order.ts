type GradeSortable = {
  displayOrder: number
  name: string
  code: string
}

function compareNatural(left: string, right: string) {
  return left.localeCompare(right, undefined, { numeric: true, sensitivity: "base" })
}

export function compareGrades(left: GradeSortable, right: GradeSortable) {
  if (left.displayOrder !== right.displayOrder) {
    return left.displayOrder - right.displayOrder
  }
  const byCode = compareNatural(left.code, right.code)
  if (byCode !== 0) {
    return byCode
  }
  return compareNatural(left.name, right.name)
}

export function inferDisplayOrder(name: string, code: string): number | null {
  for (const value of [code.trim(), name.trim()]) {
    if (!value) {
      continue
    }
    const trailing = value.match(/(?:^|[^\d])(\d+)\s*$/i)
    if (trailing) {
      const parsed = Number.parseInt(trailing[1], 10)
      if (Number.isFinite(parsed)) {
        return parsed
      }
    }
  }
  return null
}