"use client"

import Link from "next/link"
import { useEffect, useMemo, useState } from "react"

import { ConfirmDialog } from "@/components/confirm-dialog"
import { ListEmptyState } from "@/components/list-empty-state"
import { StatusBadge } from "@/components/status-badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { api } from "@/lib/api"
import { academicYearSelectLabel } from "@/lib/academic-year-select-label"
import { sortGrades } from "@/lib/grade-order"
import { notifyApiFailure, notifySuccess } from "@/lib/notify"
import { IconCopy } from "@tabler/icons-react"

type AcademicYear = { id: string; name: string; code: string; status: string; startDate: string }
type Grade = {
  id: string
  name: string
  code: string
  displayOrder: number
  levelCategory: string
  description: string | null
  status: string
}
type Section = {
  id: string
  academicYearId: string
  gradeId: string
  name: string
  code: string
  studentCapacity: number | null
  description: string | null
  status: string
}

const levelLabels: Record<string, string> = {
  pre_primary: "Pre-primary",
  primary: "Primary",
  upper_primary: "Upper primary",
  secondary: "Secondary",
  higher_secondary: "Higher secondary",
  other: "Other",
}

const emptyGrade = {
  name: "",
  code: "",
  displayOrder: "0",
  levelCategory: "primary",
  description: "",
}

const emptySection = {
  gradeId: "",
  name: "",
  code: "",
  studentCapacity: "",
  description: "",
}

export function ClassesManager() {
  const [years, setYears] = useState<AcademicYear[]>([])
  const [grades, setGrades] = useState<Grade[]>([])
  const [sections, setSections] = useState<Section[]>([])
  const [loading, setLoading] = useState(true)
  const [pending, setPending] = useState(false)
  const [editingGradeId, setEditingGradeId] = useState<string | null>(null)
  const [gradeForm, setGradeForm] = useState(emptyGrade)
  const [editingSectionId, setEditingSectionId] = useState<string | null>(null)
  const [sectionForm, setSectionForm] = useState(emptySection)
  const [removeSectionId, setRemoveSectionId] = useState<string | null>(null)
  const [selectedYearId, setSelectedYearId] = useState("")
  const [copyConfirmOpen, setCopyConfirmOpen] = useState(false)

  const selectedYear = useMemo(
    () => years.find((year) => year.id === selectedYearId) ?? null,
    [years, selectedYearId],
  )

  const manageableYears = useMemo(
    () => [...years].filter((year) => year.status !== "archived").sort((a, b) => b.startDate.localeCompare(a.startDate)),
    [years],
  )

  const previousYear = useMemo(() => {
    if (!selectedYearId) {
      return null
    }
    const sorted = [...years].sort((a, b) => a.startDate.localeCompare(b.startDate))
    const index = sorted.findIndex((year) => year.id === selectedYearId)
    if (index <= 0) {
      return null
    }
    return sorted[index - 1] ?? null
  }, [years, selectedYearId])

  const canManageSections = selectedYear != null && selectedYear.status !== "archived"

  const sortedGrades = useMemo(() => sortGrades(grades), [grades])

  async function loadYearsAndGrades() {
    const [yearsResult, gradesResult] = await Promise.all([
      api<{ academicYears: AcademicYear[] }>("/academic-years"),
      api<{ grades: Grade[] }>("/grades"),
    ])
    setYears(yearsResult.academicYears)
    setGrades(gradesResult.grades)
  }

  async function loadSections(yearId: string) {
    const result = await api<{ sections: Section[] }>(
      `/sections?academicYearId=${encodeURIComponent(yearId)}`,
    )
    setSections(result.sections)
  }

  async function loadAll() {
    setLoading(true)
    try {
      const [yearsResult, gradesResult] = await Promise.all([
        api<{ academicYears: AcademicYear[] }>("/academic-years"),
        api<{ grades: Grade[] }>("/grades"),
      ])
      setYears(yearsResult.academicYears)
      setGrades(gradesResult.grades)
      const active = yearsResult.academicYears.find((year) => year.status === "active")
      const defaultYear =
        active ?? yearsResult.academicYears.find((year) => year.status !== "archived") ?? null
      if (defaultYear) {
        setSelectedYearId((current) => current || defaultYear.id)
      } else {
        setSections([])
        setSelectedYearId("")
      }
    } catch (caught) {
      notifyApiFailure(caught, "Classes could not be loaded")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void loadAll()
  }, [])

  useEffect(() => {
    if (!selectedYearId) {
      return
    }
    void (async () => {
      setLoading(true)
      try {
        await loadSections(selectedYearId)
      } catch (caught) {
        notifyApiFailure(caught, "Sections could not be loaded")
      } finally {
        setLoading(false)
      }
    })()
  }, [selectedYearId])

  function resetGrade() {
    setEditingGradeId(null)
    setGradeForm(emptyGrade)
  }

  function beginEditGrade(grade: Grade) {
    setEditingGradeId(grade.id)
    setGradeForm({
      name: grade.name,
      code: grade.code,
      displayOrder: String(grade.displayOrder),
      levelCategory: grade.levelCategory,
      description: grade.description ?? "",
    })
    requestAnimationFrame(() => {
      window.scrollTo({ top: 0, behavior: "smooth" })
    })
  }

  function isSectionFormOpenForGrade(gradeId: string) {
    if (editingSectionId) {
      const section = sections.find((item) => item.id === editingSectionId)
      return section?.gradeId === gradeId
    }
    return sectionForm.gradeId === gradeId
  }

  function openAddSection(gradeId: string) {
    setEditingSectionId(null)
    setSectionForm({ ...emptySection, gradeId })
  }

  async function saveGrade(event: React.FormEvent) {
    event.preventDefault()
    setPending(true)
    const body = {
      name: gradeForm.name.trim(),
      code: gradeForm.code.trim(),
      displayOrder: Number.parseInt(gradeForm.displayOrder, 10) || 0,
      levelCategory: gradeForm.levelCategory as Grade["levelCategory"],
      description: gradeForm.description.trim() || undefined,
    }
    try {
      if (editingGradeId) {
        await api(`/grades/${editingGradeId}`, { method: "PATCH", body: JSON.stringify(body) })
        notifySuccess("Grade updated")
      } else {
        await api("/grades", { method: "POST", body: JSON.stringify(body) })
        notifySuccess("Grade created")
      }
      resetGrade()
      await loadYearsAndGrades()
    } catch (caught) {
      notifyApiFailure(caught, editingGradeId ? "Grade was not updated" : "Grade was not created")
    } finally {
      setPending(false)
    }
  }

  function resetSection() {
    setEditingSectionId(null)
    setSectionForm(emptySection)
  }

  function beginEditSection(section: Section) {
    setEditingSectionId(section.id)
    setSectionForm({
      gradeId: section.gradeId,
      name: section.name,
      code: section.code,
      studentCapacity: section.studentCapacity != null ? String(section.studentCapacity) : "",
      description: section.description ?? "",
    })
  }

  async function saveSection(event: React.FormEvent) {
    event.preventDefault()
    if (!selectedYear || !canManageSections) {
      return
    }
    setPending(true)
    const capacity = sectionForm.studentCapacity.trim()
    const body = {
      academicYearId: selectedYear.id,
      gradeId: sectionForm.gradeId,
      name: sectionForm.name.trim(),
      code: sectionForm.code.trim(),
      studentCapacity: capacity ? Number.parseInt(capacity, 10) : undefined,
      description: sectionForm.description.trim() || undefined,
    }
    try {
      if (editingSectionId) {
        const patch = {
          name: body.name,
          code: body.code,
          studentCapacity: capacity ? Number.parseInt(capacity, 10) : null,
          description: body.description,
        }
        await api(`/sections/${editingSectionId}`, { method: "PATCH", body: JSON.stringify(patch) })
        notifySuccess("Section updated")
      } else {
        await api("/sections", { method: "POST", body: JSON.stringify(body) })
        notifySuccess("Section created")
      }
      resetSection()
      await loadSections(selectedYear.id)
    } catch (caught) {
      notifyApiFailure(caught, editingSectionId ? "Section was not updated" : "Section was not created")
    } finally {
      setPending(false)
    }
  }

  async function confirmRemoveSection() {
    if (!selectedYear || !removeSectionId) {
      return
    }
    const id = removeSectionId
    setPending(true)
    try {
      await api(`/sections/${id}`, { method: "DELETE" })
      notifySuccess("Section removed")
      setRemoveSectionId(null)
      if (editingSectionId === id) {
        resetSection()
      }
      await loadSections(selectedYear.id)
    } catch (caught) {
      notifyApiFailure(caught, "Section was not removed")
    } finally {
      setPending(false)
    }
  }

  async function confirmCopySections() {
    if (!selectedYear) {
      return
    }
    setPending(true)
    try {
      const result = await api<{
        created: number
        skipped: number
        sourceYearName: string
      }>("/sections/copy-from-year", {
        method: "POST",
        body: JSON.stringify({
          targetAcademicYearId: selectedYear.id,
          sourceAcademicYearId: previousYear?.id,
        }),
      })
      notifySuccess(
        `Copied ${result.created} section(s) from ${result.sourceYearName}` +
          (result.skipped > 0 ? ` (${result.skipped} already existed)` : ""),
      )
      setCopyConfirmOpen(false)
      await loadSections(selectedYear.id)
    } catch (caught) {
      notifyApiFailure(caught, "Sections could not be copied")
    } finally {
      setPending(false)
    }
  }

  const sectionsByGrade = useMemo(() => {
    const map = new Map<string, Section[]>()
    for (const grade of grades) {
      map.set(grade.id, [])
    }
    for (const section of sections) {
      const list = map.get(section.gradeId) ?? []
      list.push(section)
      map.set(section.gradeId, list)
    }
    return map
  }, [grades, sections])

  return (
    <div className="flex max-w-4xl flex-col gap-6">
      {!loading && manageableYears.length === 0 ? (
        <div className="border-amber-500/40 bg-amber-500/10 rounded-lg border p-4 text-sm">
          <p className="font-medium">No academic years</p>
          <p className="text-muted-foreground mt-1">
            <Link href="/school-setup/academic-years" className="text-primary underline-offset-4 hover:underline">
              Create an academic year
            </Link>{" "}
            before adding sections. Grades (classes) are school-wide and can be defined below anytime.
          </p>
        </div>
      ) : null}

      {manageableYears.length > 0 ? (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Academic year for sections</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end">
            <div className="flex min-w-56 flex-1 flex-col gap-2">
              <Label htmlFor="section-academic-year">Academic year</Label>
              <select
                id="section-academic-year"
                className="border-input bg-background h-9 w-full rounded-md border px-3 text-sm"
                value={selectedYearId}
                onChange={(event) => {
                  setSelectedYearId(event.target.value)
                  resetSection()
                }}
              >
                {manageableYears.map((year) => (
                  <option key={year.id} value={year.id}>
                    {academicYearSelectLabel(year)}
                  </option>
                ))}
              </select>
            </div>
            {selectedYear ? (
              <p className="text-muted-foreground flex-1 text-sm">
                Sections below apply to <span className="text-foreground font-medium">{selectedYear.name}</span>.
                Grades are shared across all years.
              </p>
            ) : null}
            <Button
              type="button"
              variant="outline"
              disabled={pending || !canManageSections || !previousYear}
              onClick={() => setCopyConfirmOpen(true)}
            >
              <IconCopy className="size-4" data-icon="inline-start" />
              Copy previous year sections
            </Button>
          </CardContent>
        </Card>
      ) : null}

      <Card id="grade-form-card">
        <CardHeader>
          <CardTitle className="text-base">{editingGradeId ? "Edit grade (class)" : "Add grade (class)"}</CardTitle>
        </CardHeader>
        <CardContent>
          <form className="flex flex-col gap-4" onSubmit={(event) => void saveGrade(event)}>
            <div className="grid gap-4 md:grid-cols-2">
              <Field label="Name" value={gradeForm.name} onChange={(v) => setGradeForm((c) => ({ ...c, name: v }))} />
              <Field label="Code" value={gradeForm.code} onChange={(v) => setGradeForm((c) => ({ ...c, code: v }))} />
              <Field
                label="Display order"
                type="number"
                value={gradeForm.displayOrder}
                onChange={(v) => setGradeForm((c) => ({ ...c, displayOrder: v }))}
              />
              <div className="flex flex-col gap-2">
                <Label htmlFor="level-category">Level</Label>
                <select
                  id="level-category"
                  className="border-input bg-background h-9 w-full rounded-md border px-3 text-sm"
                  value={gradeForm.levelCategory}
                  onChange={(event) => setGradeForm((c) => ({ ...c, levelCategory: event.target.value }))}
                >
                  {Object.entries(levelLabels).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <Field
              label="Description (optional)"
              required={false}
              value={gradeForm.description}
              onChange={(v) => setGradeForm((c) => ({ ...c, description: v }))}
            />
            <div className="flex flex-wrap gap-2">
              <Button type="submit" disabled={pending}>
                {pending ? "Saving..." : editingGradeId ? "Save changes" : "Create grade"}
              </Button>
              {editingGradeId ? (
                <Button type="button" variant="outline" onClick={resetGrade}>
                  Cancel
                </Button>
              ) : null}
            </div>
          </form>
        </CardContent>
      </Card>

      <div className="flex flex-col gap-3">
        <h2 className="text-lg font-medium">Grades and sections</h2>
        {loading ? <p className="text-muted-foreground text-sm">Loading...</p> : null}
        {!loading && grades.length === 0 ? (
          <ListEmptyState
            title="No grades yet"
            description="Add Class I, Class II, and so on using the form above."
            illustrationSrc="/illustrations/classes_empty.png"
          />
        ) : null}
        {sortedGrades.map((grade) => (
          <Card key={grade.id}>
            <CardHeader className="pb-2">
              <div className="flex flex-wrap items-center gap-2">
                <CardTitle className="text-base">{grade.name}</CardTitle>
                <span className="text-muted-foreground text-sm">{grade.code}</span>
                <StatusBadge value={grade.status} />
                <span className="text-muted-foreground text-sm">{levelLabels[grade.levelCategory] ?? grade.levelCategory}</span>
              </div>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              <div className="flex flex-wrap gap-2">
                <Button type="button" size="sm" variant="outline" disabled={pending} onClick={() => beginEditGrade(grade)}>
                  Edit grade
                </Button>
                {canManageSections ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={pending}
                    onClick={() => openAddSection(grade.id)}
                  >
                    Add section
                  </Button>
                ) : null}
              </div>
              {canManageSections && isSectionFormOpenForGrade(grade.id) ? (
                <SectionFormPanel
                  gradeName={grade.name}
                  editingSectionId={editingSectionId}
                  sectionForm={sectionForm}
                  pending={pending}
                  onChange={setSectionForm}
                  onCancel={resetSection}
                  onSubmit={(event) => void saveSection(event)}
                />
              ) : null}
              {(sectionsByGrade.get(grade.id) ?? []).length === 0 ? (
                <p className="text-muted-foreground text-sm">No sections for this grade yet.</p>
              ) : (
                <ul className="flex flex-col gap-2">
                  {(sectionsByGrade.get(grade.id) ?? []).map((section) => (
                    <li
                      key={section.id}
                      className="border-border flex flex-col gap-2 rounded-md border p-3 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div>
                        <SectionSummary section={section} />
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={pending}
                          onClick={() => beginEditSection(section)}
                        >
                          Edit
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={pending}
                          onClick={() => setRemoveSectionId(section.id)}
                        >
                          Remove
                        </Button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        ))}
      </div>

      <ConfirmDialog
        open={copyConfirmOpen}
        onOpenChange={(open) => {
          if (!open && !pending) {
            setCopyConfirmOpen(false)
          }
        }}
        title="Copy sections from previous year?"
        description={
          previousYear && selectedYear
            ? `Copy all active sections from ${previousYear.name} into ${selectedYear.name}. Existing sections with the same grade and code are skipped.`
            : "Copy sections from the previous academic year."
        }
        confirmLabel="Copy sections"
        destructive={false}
        pending={pending}
        onConfirm={confirmCopySections}
      />

      <ConfirmDialog
        open={removeSectionId !== null}
        onOpenChange={(open) => {
          if (!open && !pending) {
            setRemoveSectionId(null)
          }
        }}
        title="Remove section?"
        description="Student enrollment is not linked yet in this milestone."
        confirmLabel="Remove section"
        pending={pending}
        onConfirm={confirmRemoveSection}
      />
    </div>
  )
}

type SectionFormState = typeof emptySection

function SectionFormPanel({
  gradeName,
  editingSectionId,
  sectionForm,
  pending,
  onChange,
  onCancel,
  onSubmit,
}: {
  gradeName: string
  editingSectionId: string | null
  sectionForm: SectionFormState
  pending: boolean
  onChange: (value: SectionFormState) => void
  onCancel: () => void
  onSubmit: (event: React.FormEvent) => void
}) {
  const formIdSuffix = sectionForm.gradeId || "section"
  return (
    <div className="border-border bg-muted/30 rounded-lg border p-4">
      <p className="mb-3 text-sm font-medium">{editingSectionId ? "Edit section" : "Add section"}</p>
      <form className="flex flex-col gap-4" onSubmit={onSubmit}>
        <p className="text-muted-foreground text-sm">
          Class: <span className="text-foreground font-medium">{gradeName}</span>
        </p>
        <div className="grid gap-4 md:grid-cols-2">
          <SectionField
            id={`section-name-${formIdSuffix}`}
            label="Section name"
            value={sectionForm.name}
            onChange={(v) => onChange({ ...sectionForm, name: v })}
          />
          <SectionField
            id={`section-code-${formIdSuffix}`}
            label="Code"
            value={sectionForm.code}
            onChange={(v) => onChange({ ...sectionForm, code: v })}
          />
          <SectionField
            id={`section-capacity-${formIdSuffix}`}
            label="Student capacity (optional)"
            type="number"
            required={false}
            value={sectionForm.studentCapacity}
            onChange={(v) => onChange({ ...sectionForm, studentCapacity: v })}
          />
        </div>
        <SectionField
          id={`section-description-${formIdSuffix}`}
          label="Description (optional)"
          required={false}
          value={sectionForm.description}
          onChange={(v) => onChange({ ...sectionForm, description: v })}
        />
        <div className="flex flex-wrap gap-2">
          <Button type="submit" disabled={pending}>
            {pending ? "Saving..." : editingSectionId ? "Save section" : "Create section"}
          </Button>
          <Button type="button" variant="outline" onClick={onCancel}>
            Cancel
          </Button>
        </div>
      </form>
    </div>
  )
}

function SectionField({
  id,
  label,
  value,
  onChange,
  type = "text",
  required = true,
}: {
  id: string
  label: string
  value: string
  onChange: (value: string) => void
  type?: string
  required?: boolean
}) {
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id}>{label}</Label>
      <Input id={id} type={type} value={value} required={required} onChange={(event) => onChange(event.target.value)} />
    </div>
  )
}

function SectionSummary({ section }: { section: Section }) {
  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-medium">{section.name}</span>
        <span className="text-muted-foreground text-sm">{section.code}</span>
        <StatusBadge value={section.status} />
      </div>
      {section.studentCapacity != null ? (
        <p className="text-muted-foreground text-sm">Capacity: {section.studentCapacity}</p>
      ) : null}
      {section.description ? <p className="text-sm">{section.description}</p> : null}
    </>
  )
}

function Field({
  label,
  value,
  onChange,
  type = "text",
  required = true,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  type?: string
  required?: boolean
}) {
  const id = label.toLowerCase().replace(/[^a-z0-9]+/g, "-")
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id}>{label}</Label>
      <Input id={id} type={type} value={value} required={required} onChange={(event) => onChange(event.target.value)} />
    </div>
  )
}