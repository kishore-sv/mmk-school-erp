import type { grades as gradesTable } from "../../../db/schema"

type GradeRow = typeof gradesTable.$inferSelect

export function orderedActiveGrades(rows: GradeRow[]) {
  return rows
    .filter((row) => row.status === "active")
    .sort((a, b) => a.displayOrder - b.displayOrder || a.name.localeCompare(b.name))
}

export function suggestNextGradeId(currentGradeId: string, grades: GradeRow[]): string | null {
  const ordered = orderedActiveGrades(grades)
  const index = ordered.findIndex((g) => g.id === currentGradeId)
  if (index < 0) {
    return null
  }
  const next = ordered[index + 1]
  return next?.id ?? null
}

export function isFinalGrade(currentGradeId: string, grades: GradeRow[]) {
  const ordered = orderedActiveGrades(grades)
  if (ordered.length === 0) {
    return false
  }
  return ordered[ordered.length - 1]?.id === currentGradeId
}

export function defaultPromotionDecision(
  currentGradeId: string,
  grades: GradeRow[],
): "promoted" | "completed" | "pending" {
  const next = suggestNextGradeId(currentGradeId, grades)
  if (next) {
    return "promoted"
  }
  if (isFinalGrade(currentGradeId, grades)) {
    return "completed"
  }
  return "pending"
}