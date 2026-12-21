"use client"

import { useCallback, useEffect, useMemo, useState } from "react"

import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { NativeSelect } from "@/components/ui/native-select"
import { api } from "@/lib/api"
import { downloadSchoolPost } from "@/lib/download-api"
import { academicYearSelectRecord } from "@/lib/academic-year-select-label"
import { notifyApiFailure, notifySuccess } from "@/lib/notify"
import { sectionSelectLabel } from "@/lib/section-select-label"

import type { AcademicYear, Grade, Section } from "../student-management/student-types"

type ExportKind = "student" | "teacher" | "parent"

type FieldDef = { key: string; label: string }

const DEFAULT_KEYS: Record<ExportKind, string[]> = {
  student: [
    "first_name",
    "last_name",
    "date_of_birth",
    "admission_number",
    "roll_number",
    "academic_year",
    "grade",
    "section",
    "primary_guardian_name",
    "primary_guardian_phone",
    "status",
  ],
  teacher: [
    "first_name",
    "last_name",
    "employee_id",
    "designation",
    "department",
    "work_email",
    "work_phone",
    "employment_status",
    "status",
  ],
  parent: ["full_name", "phone", "email", "linked_student_names", "linked_student_classes", "status"],
}

export function DownloadRecordsDialog({
  kind,
  open,
  onOpenChange,
}: {
  kind: ExportKind
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const pathBase = kind === "student" ? "/students/export" : kind === "teacher" ? "/teachers/export" : "/parents/export"
  const title = kind === "student" ? "Download students" : kind === "teacher" ? "Download teachers" : "Download parents"

  const [fields, setFields] = useState<FieldDef[]>([])
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [columnSearch, setColumnSearch] = useState("")
  const [format, setFormat] = useState<"xlsx" | "csv">("xlsx")
  const [matchCount, setMatchCount] = useState<number | null>(null)
  const [downloading, setDownloading] = useState(false)

  const [years, setYears] = useState<AcademicYear[]>([])
  const [grades, setGrades] = useState<Grade[]>([])
  const [sections, setSections] = useState<Section[]>([])
  const [departments, setDepartments] = useState<Array<{ id: string; name: string }>>([])

  const [filters, setFilters] = useState<Record<string, string>>({
    q: "",
    status: "active",
    academicYearId: "",
    gradeId: "",
    sectionId: "",
    departmentId: "",
    employmentStatus: "",
    relationshipType: "",
  })

  useEffect(() => {
    if (!open) {
      return
    }
    void api<{ fields: FieldDef[] }>(`${pathBase}/fields`)
      .then((data) => {
        setFields(data.fields)
        setSelected(new Set(DEFAULT_KEYS[kind].filter((k) => data.fields.some((f) => f.key === k))))
      })
      .catch((caught) => notifyApiFailure(caught, "Export fields could not be loaded"))

    void api<{ academicYears: AcademicYear[] }>("/academic-years")
      .then((data) => setYears(data.academicYears))
      .catch(() => setYears([]))
    void api<{ grades: Grade[] }>("/grades")
      .then((data) => setGrades(data.grades))
      .catch(() => setGrades([]))
    if (kind === "teacher") {
      void api<{ departments: Array<{ id: string; name: string }> }>("/departments")
        .then((data) => setDepartments(data.departments))
        .catch(() => setDepartments([]))
    }
  }, [open, kind, pathBase])

  useEffect(() => {
    if (!open) {
      return
    }
    const yearId = filters.academicYearId || years.find((y) => y.status === "active")?.id
    if (!yearId) {
      setSections([])
      return
    }
    void api<{ sections: Section[] }>(`/sections?academicYearId=${encodeURIComponent(yearId)}`)
      .then((data) => setSections(data.sections))
      .catch(() => setSections([]))
  }, [open, filters.academicYearId, years])

  const buildFiltersPayload = useCallback(() => {
    const payload: Record<string, string> = {}
    if (filters.q.trim()) {
      payload.q = filters.q.trim()
    }
    if (filters.status) {
      payload.status = filters.status
    }
    if (filters.academicYearId) {
      payload.academicYearId = filters.academicYearId
    }
    if (filters.gradeId) {
      payload.gradeId = filters.gradeId
    }
    if (filters.sectionId) {
      payload.sectionId = filters.sectionId
    }
    if (kind === "teacher") {
      if (filters.departmentId) {
        payload.departmentId = filters.departmentId
      }
      if (filters.employmentStatus) {
        payload.employmentStatus = filters.employmentStatus
      }
    }
    if (kind === "parent" && filters.relationshipType) {
      payload.relationshipType = filters.relationshipType
    }
    return payload
  }, [filters, kind])

  useEffect(() => {
    if (!open) {
      return
    }
    const timer = window.setTimeout(() => {
      void api<{ count: number }>(`${pathBase}/count`, {
        method: "POST",
        body: JSON.stringify({ filters: buildFiltersPayload() }),
      })
        .then((data) => setMatchCount(data.count))
        .catch(() => setMatchCount(null))
    }, 350)
    return () => window.clearTimeout(timer)
  }, [open, pathBase, buildFiltersPayload])

  const visibleFields = useMemo(() => {
    const q = columnSearch.trim().toLowerCase()
    if (!q) {
      return fields
    }
    return fields.filter((f) => f.label.toLowerCase().includes(q) || f.key.includes(q))
  }, [fields, columnSearch])

  const toggleColumn = (key: string, checked: boolean) => {
    setSelected((prev) => {
      const next = new Set(prev)
      if (checked) {
        next.add(key)
      } else {
        next.delete(key)
      }
      return next
    })
  }

  const runDownload = async () => {
    const columns = fields.map((f) => f.key).filter((k) => selected.has(k))
    if (columns.length === 0 || !matchCount) {
      return
    }
    setDownloading(true)
    try {
      await downloadSchoolPost(
        pathBase,
        { filters: buildFiltersPayload(), columns, format },
        `${kind}s-export.${format === "csv" ? "csv" : "xlsx"}`,
      )
      notifySuccess("Download started")
      onOpenChange(false)
    } catch (caught) {
      notifyApiFailure(caught, "Export failed")
    } finally {
      setDownloading(false)
    }
  }

  const filteredSections = filters.gradeId
    ? sections.filter((s) => s.gradeId === filters.gradeId)
    : sections

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>Choose filters and columns. Only your school&apos;s records are included.</DialogDescription>
        </DialogHeader>

        <div className="grid gap-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <FilterField label="Search">
              <Input
                value={filters.q}
                onChange={(event) => setFilters((f) => ({ ...f, q: event.target.value }))}
                placeholder={kind === "parent" ? "Name, phone, student…" : "Search…"}
              />
            </FilterField>
            <FilterSelect
              label="Status"
              value={filters.status}
              onChange={(value) => setFilters((f) => ({ ...f, status: value }))}
              options={{
                active: "Active",
                inactive: "Inactive",
                archived: "Archived",
              }}
            />
            {(kind === "student" || kind === "parent") && (
              <>
                <FilterSelect
                  label="Academic year"
                  value={filters.academicYearId}
                  onChange={(value) => setFilters((f) => ({ ...f, academicYearId: value, gradeId: "", sectionId: "" }))}
                  options={{ "": "All years", ...academicYearSelectRecord(years) }}
                />
                <FilterSelect
                  label="Grade"
                  value={filters.gradeId}
                  onChange={(value) => setFilters((f) => ({ ...f, gradeId: value, sectionId: "" }))}
                  options={{ "": "All grades", ...Object.fromEntries(grades.map((g) => [g.id, g.name])) }}
                />
                <FilterSelect
                  label="Section"
                  value={filters.sectionId}
                  onChange={(value) => setFilters((f) => ({ ...f, sectionId: value }))}
                  options={{
                    "": "All sections",
                    ...Object.fromEntries(filteredSections.map((s) => [s.id, sectionSelectLabel(s, grades)])),
                  }}
                />
              </>
            )}
            {kind === "teacher" && (
              <>
                <FilterSelect
                  label="Department"
                  value={filters.departmentId}
                  onChange={(value) => setFilters((f) => ({ ...f, departmentId: value }))}
                  options={{ "": "All departments", ...Object.fromEntries(departments.map((d) => [d.id, d.name])) }}
                />
                <FilterSelect
                  label="Employment status"
                  value={filters.employmentStatus}
                  onChange={(value) => setFilters((f) => ({ ...f, employmentStatus: value }))}
                  options={{
                    "": "All",
                    active: "Active",
                    on_leave: "On leave",
                    inactive: "Inactive",
                  }}
                />
              </>
            )}
            {kind === "parent" && (
              <FilterSelect
                label="Relationship"
                value={filters.relationshipType}
                onChange={(value) => setFilters((f) => ({ ...f, relationshipType: value }))}
                options={{
                  "": "All",
                  father: "Father",
                  mother: "Mother",
                  guardian: "Guardian",
                  grandparent: "Grandparent",
                  other: "Other",
                }}
              />
            )}
          </div>

          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Label>Columns</Label>
              <div className="flex gap-2">
                <Button type="button" variant="ghost" size="sm" onClick={() => setSelected(new Set(fields.map((f) => f.key)))}>
                  Select all
                </Button>
                <Button type="button" variant="ghost" size="sm" onClick={() => setSelected(new Set())}>
                  Clear all
                </Button>
              </div>
            </div>
            <Input
              placeholder="Search columns…"
              value={columnSearch}
              onChange={(event) => setColumnSearch(event.target.value)}
            />
            <div className="max-h-48 overflow-y-auto rounded-md border p-3">
              <div className="grid gap-2 sm:grid-cols-2">
                {visibleFields.map((field) => (
                  <label key={field.key} className="flex items-center gap-2 text-sm">
                    <Checkbox
                      checked={selected.has(field.key)}
                      onCheckedChange={(checked) => toggleColumn(field.key, checked === true)}
                    />
                    {field.label}
                  </label>
                ))}
              </div>
            </div>
          </div>

          <FilterField label="File format">
            <NativeSelect value={format} onChange={(event) => setFormat(event.target.value as "csv" | "xlsx")}>
              <option value="xlsx">Excel (.xlsx)</option>
              <option value="csv">CSV</option>
            </NativeSelect>
          </FilterField>

          <p className="text-sm text-muted-foreground">
            {matchCount === null
              ? "Counting matching records…"
              : `${matchCount} ${kind}${matchCount === 1 ? "" : "s"} match your selected filters.`}
          </p>
        </div>

        <DialogFooter className="flex-col gap-2 sm:flex-col">
          <Button
            type="button"
            className="w-full sm:max-w-xs sm:self-center"
            disabled={downloading || selected.size === 0 || !matchCount}
            onClick={() => void runDownload()}
          >
            {downloading ? "Preparing download…" : "Download"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function FilterField({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <Label>{label}</Label>
      {children}
    </div>
  )
}

function FilterSelect({
  label,
  value,
  onChange,
  options,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  options: Record<string, string>
}) {
  return (
    <FilterField label={label}>
      <NativeSelect value={value} onChange={(event) => onChange(event.target.value)}>
        {Object.entries(options).map(([key, text]) => (
          <option key={key || "empty"} value={key}>
            {text}
          </option>
        ))}
      </NativeSelect>
    </FilterField>
  )
}