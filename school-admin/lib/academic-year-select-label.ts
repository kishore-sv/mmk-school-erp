const STATUS_LABELS: Record<string, string> = {
  draft: "Draft",
  upcoming: "Upcoming",
  active: "Active",
  completed: "Completed",
  archived: "Archived",
}

export function academicYearSelectLabel(year: { name: string; status: string }) {
  const status = STATUS_LABELS[year.status] ?? year.status.replaceAll("_", " ")
  return `${year.name} (${status})`
}