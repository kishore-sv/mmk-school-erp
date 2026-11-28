type GradeSortable = {
  id?: string
  status?: string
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

export function sortGrades<T extends GradeSortable>(list: T[]): T[] {
  return [...list].sort(compareGrades)
}

export function suggestNextGradeId<T extends GradeSortable & { id: string }>(
  currentGradeId: string,
  grades: T[],
): string | null {
  const ordered = sortGrades(grades.filter((row) => row.status === "active" || row.status === undefined))
  const index = ordered.findIndex((g) => g.id === currentGradeId)
  if (index < 0) {
    return null
  }
  return ordered[index + 1]?.id ?? null
}