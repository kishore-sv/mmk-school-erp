/** Minimal shapes for section dropdown labels (any feature module). */
export type SectionSelectGrade = { id: string; name: string; code?: string }
export type SectionSelectSection = { id: string; gradeId: string; name: string; code?: string }

/**
 * Label for section `<select>` options: `{grade}-{section}` (e.g. `1-A`, `10-B`).
 * Use everywhere a user picks a section so duplicate section names across grades stay distinct.
 */
export function sectionSelectLabel(section: SectionSelectSection, grades: SectionSelectGrade[]): string {
  const grade = grades.find((item) => item.id === section.gradeId)
  const gradeLabel = grade?.name.trim() || grade?.code?.trim() || "Class"
  const sectionLabel = section.name.trim() || section.code?.trim() || "Section"
  return `${gradeLabel}-${sectionLabel}`
}

export function sectionSelectOptions(
  sections: SectionSelectSection[],
  grades: SectionSelectGrade[],
): Array<{ value: string; label: string }> {
  return sections.map((section) => ({
    value: section.id,
    label: sectionSelectLabel(section, grades),
  }))
}