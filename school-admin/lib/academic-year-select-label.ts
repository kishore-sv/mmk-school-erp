const STATUS_LABELS: Record<string, string> = {
  draft: "Draft",
  upcoming: "Upcoming",
  active: "Active",
  completed: "Completed",
  archived: "Archived",
}

export type AcademicYearSelectable = { id: string; name: string; status: string }

export function academicYearSelectLabel(year: AcademicYearSelectable) {
  const status = STATUS_LABELS[year.status] ?? year.status.replaceAll("_", " ")
  return `${year.name} (${status})`
}

/** For `<select>` / FilterSelect `options` records keyed by year id. */
export function academicYearSelectRecord(years: AcademicYearSelectable[]) {
  return Object.fromEntries(years.map((year) => [year.id, academicYearSelectLabel(year)]))
}

/** For components that expect `{ value, label }[]`. */
export function academicYearSelectOptions(years: AcademicYearSelectable[]) {
  return years.map((year) => ({ value: year.id, label: academicYearSelectLabel(year) }))
}