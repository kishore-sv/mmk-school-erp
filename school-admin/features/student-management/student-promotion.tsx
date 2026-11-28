"use client"

import { useCallback, useEffect, useMemo, useState } from "react"

import { ConfirmDialog } from "@/components/confirm-dialog"
import { ListEmptyState } from "@/components/list-empty-state"
import { StatusBadge } from "@/components/status-badge"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Button, buttonVariants } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination"
import {
  Sheet,
  SheetContent,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { cn } from "cn"
import { api } from "@/lib/api"
import { formatDisplayDateTime } from "@/lib/format-display-date"
import { notifyApiFailure, notifySuccess } from "@/lib/notify"
import { academicYearSelectOptions } from "@/lib/academic-year-select-label"
import { suggestNextGradeId, sortGrades } from "@/lib/grade-order"
import { sectionSelectLabel } from "@/lib/section-select-label"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible"
import { IconChevronDown, IconPlayerPlay, IconSparkles, IconWand } from "@tabler/icons-react"

import type { AcademicYear, Grade, Section } from "./student-types"
import type {
  PromotionBatch,
  PromotionOverview,
  PromotionPreview,
  PromotionStudentRow,
  SectionStat,
} from "./student-promotion-types"

const DECISIONS = [
  { value: "pending", label: "Pending" },
  { value: "promoted", label: "Promoted" },
  { value: "retained", label: "Retained" },
  { value: "completed", label: "Completed" },
  { value: "leaving_school", label: "Leaving school" },
]

function SearchableSelect({
  label,
  value,
  onChange,
  options,
  placeholder = "Select",
}: {
  label: string
  value: string
  onChange: (value: string) => void
  options: Array<{ value: string; label: string }>
  placeholder?: string
}) {
  const [search, setSearch] = useState("")
  const shown = options.filter(
    (option) => option.label.toLowerCase().includes(search.toLowerCase()) || option.value === value,
  )
  const id = `promotion-year-${label.replace(/\s+/g, "-").toLowerCase()}`
  return (
    <div className="flex min-w-48 flex-1 flex-col gap-2">
      <Label htmlFor={id}>{label}</Label>
      {options.length > 6 ? (
        <Input
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder={`Search ${label.toLowerCase()}`}
        />
      ) : null}
      <select
        id={id}
        className="border-input bg-background h-9 w-full rounded-md border px-3 text-sm"
        value={value}
        onChange={(event) => onChange(event.target.value)}
      >
        <option value="">{placeholder}</option>
        {shown.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </div>
  )
}

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("")
}

export function StudentPromotion() {
  const [years, setYears] = useState<AcademicYear[]>([])
  const [grades, setGrades] = useState<Grade[]>([])
  const [sourceSections, setSourceSections] = useState<Section[]>([])
  const [destSections, setDestSections] = useState<Section[]>([])

  const [sourceYearId, setSourceYearId] = useState("")
  const [destYearId, setDestYearId] = useState("")
  const [batch, setBatch] = useState<PromotionBatch | null>(null)
  const [overview, setOverview] = useState<PromotionOverview | null>(null)

  const [students, setStudents] = useState<PromotionStudentRow[]>([])
  const [page, setPage] = useState(1)
  const [pagination, setPagination] = useState({ page: 1, pageSize: 20, total: 0, totalPages: 1 })
  const [search, setSearch] = useState("")
  const [debouncedSearch, setDebouncedSearch] = useState("")
  const [filters, setFilters] = useState({
    sourceGradeId: "",
    sourceSectionId: "",
    decision: "",
    destinationGradeId: "",
    destinationSectionId: "",
    itemStatus: "",
  })
  const [loading, setLoading] = useState(false)
  const [selected, setSelected] = useState<Set<string>>(new Set())

  const [editStudent, setEditStudent] = useState<PromotionStudentRow | null>(null)
  const [editForm, setEditForm] = useState({
    decision: "pending",
    destinationGradeId: "",
    destinationSectionId: "",
    destinationRollNumber: "",
    reason: "",
  })
  const [sectionStats, setSectionStats] = useState<SectionStat[]>([])

  const [sectionFlow, setSectionFlow] = useState({
    sourceGradeId: "",
    sourceSectionId: "",
    destinationSectionId: "",
  })
  const [sectionStudentCount, setSectionStudentCount] = useState<number | null>(null)
  const [sectionFlowPending, setSectionFlowPending] = useState(false)
  const [executeSectionScope, setExecuteSectionScope] = useState<{
    sourceGradeId: string
    sourceSectionId: string
  } | null>(null)

  const [previewOpen, setPreviewOpen] = useState(false)
  const [preview, setPreview] = useState<PromotionPreview | null>(null)
  const [executeOpen, setExecuteOpen] = useState(false)
  const [executePending, setExecutePending] = useState(false)

  const [history, setHistory] = useState<PromotionBatch[]>([])
  const [historyLoading, setHistoryLoading] = useState(false)
  const [historyDetail, setHistoryDetail] = useState<PromotionBatch | null>(null)
  const [historyItems, setHistoryItems] = useState<Array<Record<string, unknown>>>([])

  useEffect(() => {
    const handle = window.setTimeout(() => setDebouncedSearch(search.trim()), 350)
    return () => window.clearTimeout(handle)
  }, [search])

  useEffect(() => {
    setPage(1)
  }, [debouncedSearch, filters, sourceYearId, destYearId])

  useEffect(() => {
    if (sectionFlow.sourceGradeId && sectionFlow.sourceSectionId) {
      setFilters((filtersState) => ({
        ...filtersState,
        sourceGradeId: sectionFlow.sourceGradeId,
        sourceSectionId: sectionFlow.sourceSectionId,
      }))
    }
  }, [sectionFlow.sourceGradeId, sectionFlow.sourceSectionId])

  useEffect(() => {
    void (async () => {
      try {
        const [yearsResult, gradesResult] = await Promise.all([
          api<{ academicYears: AcademicYear[] }>("/academic-years"),
          api<{ grades: Grade[] }>("/grades"),
        ])
        setYears(yearsResult.academicYears)
        setGrades(gradesResult.grades)
        const sortedYears = [...yearsResult.academicYears].sort((a, b) => a.name.localeCompare(b.name))
        const active = sortedYears.find((y) => y.status === "active")
        if (active) {
          setSourceYearId(active.id)
          const activeIndex = sortedYears.findIndex((y) => y.id === active.id)
          const nextYear = sortedYears[activeIndex + 1]
          if (nextYear && nextYear.status !== "archived" && nextYear.status !== "completed") {
            setDestYearId(nextYear.id)
          }
        }
      } catch (caught) {
        notifyApiFailure(caught, "Academic years could not be loaded")
      }
    })()
  }, [])

  useEffect(() => {
    if (!sourceYearId) {
      setSourceSections([])
      return
    }
    void (async () => {
      try {
        const result = await api<{ sections: Section[] }>(`/sections?academicYearId=${sourceYearId}`)
        setSourceSections(result.sections)
      } catch {
        setSourceSections([])
      }
    })()
  }, [sourceYearId])

  useEffect(() => {
    if (!destYearId) {
      setDestSections([])
      return
    }
    void (async () => {
      try {
        const result = await api<{ sections: Section[] }>(`/sections?academicYearId=${destYearId}`)
        setDestSections(result.sections)
      } catch {
        setDestSections([])
      }
    })()
  }, [destYearId])

  const openBatch = useCallback(async () => {
    if (!sourceYearId || !destYearId) {
      return
    }
    setLoading(true)
    try {
      const result = await api<{ batch: PromotionBatch }>("/student-promotions/batches", {
        method: "POST",
        body: JSON.stringify({
          sourceAcademicYearId: sourceYearId,
          destinationAcademicYearId: destYearId,
        }),
      })
      setBatch(result.batch)
      const overviewResult = await api<{ overview: PromotionOverview }>(
        `/student-promotions/batches/${result.batch.id}/overview`,
      )
      setOverview(overviewResult.overview)
      setSelected(new Set())
    } catch (caught) {
      notifyApiFailure(caught, "Promotion batch could not be opened")
      setBatch(null)
      setOverview(null)
    } finally {
      setLoading(false)
    }
  }, [sourceYearId, destYearId])

  useEffect(() => {
    if (sourceYearId && destYearId && sourceYearId !== destYearId) {
      void openBatch()
    } else {
      setBatch(null)
      setOverview(null)
      setStudents([])
    }
  }, [sourceYearId, destYearId, openBatch])

  const loadStudents = useCallback(async () => {
    if (!batch?.id) {
      return
    }
    setLoading(true)
    try {
      const params = new URLSearchParams()
      params.set("page", String(page))
      params.set("pageSize", "20")
      if (debouncedSearch) {
        params.set("q", debouncedSearch)
      }
      if (filters.sourceGradeId) {
        params.set("sourceGradeId", filters.sourceGradeId)
      }
      if (filters.sourceSectionId) {
        params.set("sourceSectionId", filters.sourceSectionId)
      }
      if (filters.decision) {
        params.set("decision", filters.decision)
      }
      if (filters.destinationGradeId) {
        params.set("destinationGradeId", filters.destinationGradeId)
      }
      if (filters.destinationSectionId) {
        params.set("destinationSectionId", filters.destinationSectionId)
      }
      if (filters.itemStatus) {
        params.set("itemStatus", filters.itemStatus)
      }
      const result = await api<{ students: PromotionStudentRow[]; pagination: typeof pagination }>(
        `/student-promotions/batches/${batch.id}/students?${params.toString()}`,
      )
      setStudents(result.students)
      setPagination(result.pagination)
      if (batch.id) {
        const overviewResult = await api<{ overview: PromotionOverview }>(
          `/student-promotions/batches/${batch.id}/overview`,
        )
        setOverview(overviewResult.overview)
      }
    } catch (caught) {
      notifyApiFailure(caught, "Promotion students could not be loaded")
    } finally {
      setLoading(false)
    }
  }, [batch?.id, page, debouncedSearch, filters])

  useEffect(() => {
    void loadStudents()
  }, [loadStudents])

  const destSectionsForGrade = useMemo(() => {
    if (!editForm.destinationGradeId) {
      return destSections
    }
    return destSections.filter((s) => s.gradeId === editForm.destinationGradeId)
  }, [destSections, editForm.destinationGradeId])

  const orderedGrades = useMemo(() => sortGrades(grades), [grades])

  const sectionFlowNextGradeId = useMemo(
    () => (sectionFlow.sourceGradeId ? suggestNextGradeId(sectionFlow.sourceGradeId, grades) : null),
    [sectionFlow.sourceGradeId, grades],
  )

  const sectionFlowNextGradeName = useMemo(
    () => (sectionFlowNextGradeId ? grades.find((g) => g.id === sectionFlowNextGradeId)?.name ?? null : null),
    [sectionFlowNextGradeId, grades],
  )

  const sectionFlowSourceSections = useMemo(
    () =>
      sourceSections.filter(
        (s) => s.status === "active" && (!sectionFlow.sourceGradeId || s.gradeId === sectionFlow.sourceGradeId),
      ),
    [sourceSections, sectionFlow.sourceGradeId],
  )

  const sectionFlowDestSections = useMemo(
    () =>
      destSections.filter(
        (s) => s.status === "active" && sectionFlowNextGradeId && s.gradeId === sectionFlowNextGradeId,
      ),
    [destSections, sectionFlowNextGradeId],
  )

  useEffect(() => {
    if (!batch?.id || !sectionFlow.sourceGradeId || !sectionFlow.sourceSectionId) {
      setSectionStudentCount(null)
      return
    }
    void (async () => {
      try {
        const params = new URLSearchParams()
        params.set("page", "1")
        params.set("pageSize", "1")
        params.set("sourceGradeId", sectionFlow.sourceGradeId)
        params.set("sourceSectionId", sectionFlow.sourceSectionId)
        const result = await api<{ pagination: { total: number } }>(
          `/student-promotions/batches/${batch.id}/students?${params.toString()}`,
        )
        setSectionStudentCount(result.pagination.total)
      } catch {
        setSectionStudentCount(null)
      }
    })()
  }, [batch?.id, sectionFlow.sourceGradeId, sectionFlow.sourceSectionId])

  async function refreshAfterMutation() {
    await loadStudents()
  }

  async function runBulk(patch: Record<string, unknown>) {
    if (!batch?.id || selected.size === 0) {
      return
    }
    try {
      await api(`/student-promotions/batches/${batch.id}/students/bulk`, {
        method: "PATCH",
        body: JSON.stringify({ studentIds: [...selected], ...patch }),
      })
      notifySuccess(`Updated ${selected.size} student(s)`)
      setSelected(new Set())
      await refreshAfterMutation()
    } catch (caught) {
      notifyApiFailure(caught, "Bulk update failed")
    }
  }

  async function autoAllocateSections() {
    if (!batch?.id) {
      return
    }
    try {
      const result = await api<{ assignments: Array<{ studentId: string }> }>(
        `/student-promotions/batches/${batch.id}/suggest-sections`,
        { method: "POST", body: "{}" },
      )
      notifySuccess(`Suggested sections for ${result.assignments.length} student(s)`)
      await refreshAfterMutation()
    } catch (caught) {
      notifyApiFailure(caught, "Section suggestion failed")
    }
  }

  async function autoRollNumbers() {
    if (!batch?.id) {
      return
    }
    try {
      const result = await api<{ suggestions: Array<{ studentId: string }> }>(
        `/student-promotions/batches/${batch.id}/suggest-roll-numbers`,
        { method: "POST", body: "{}" },
      )
      notifySuccess(`Suggested roll numbers for ${result.suggestions.length} student(s)`)
      await refreshAfterMutation()
    } catch (caught) {
      notifyApiFailure(caught, "Roll number suggestion failed")
    }
  }

  async function openPreview(scope?: { sourceGradeId: string; sourceSectionId: string }) {
    if (!batch?.id) {
      return
    }
    try {
      const params = new URLSearchParams()
      if (scope) {
        params.set("sourceGradeId", scope.sourceGradeId)
        params.set("sourceSectionId", scope.sourceSectionId)
      }
      const query = params.toString()
      const result = await api<PromotionPreview>(
        `/student-promotions/batches/${batch.id}/preview${query ? `?${query}` : ""}`,
      )
      setPreview(result)
      setExecuteSectionScope(scope ?? null)
      setPreviewOpen(true)
    } catch (caught) {
      notifyApiFailure(caught, "Preview could not be loaded")
    }
  }

  async function prepareSectionFlow() {
    if (
      !batch?.id ||
      !sectionFlow.sourceGradeId ||
      !sectionFlow.sourceSectionId ||
      !sectionFlow.destinationSectionId ||
      !sectionFlowNextGradeId
    ) {
      return
    }
    setSectionFlowPending(true)
    try {
      const prepare = await api<{ prepared: number }>(
        `/student-promotions/batches/${batch.id}/prepare-section`,
        {
          method: "POST",
          body: JSON.stringify({
            sourceGradeId: sectionFlow.sourceGradeId,
            sourceSectionId: sectionFlow.sourceSectionId,
            destinationGradeId: sectionFlowNextGradeId,
            destinationSectionId: sectionFlow.destinationSectionId,
          }),
        },
      )
      setFilters({
        sourceGradeId: sectionFlow.sourceGradeId,
        sourceSectionId: sectionFlow.sourceSectionId,
        decision: "",
        destinationGradeId: sectionFlowNextGradeId,
        destinationSectionId: sectionFlow.destinationSectionId,
        itemStatus: "",
      })
      notifySuccess(`Prepared ${prepare.prepared} student(s) for promotion`)
      await openPreview({
        sourceGradeId: sectionFlow.sourceGradeId,
        sourceSectionId: sectionFlow.sourceSectionId,
      })
      await refreshAfterMutation()
    } catch (caught) {
      notifyApiFailure(caught, "Section could not be prepared for promotion")
    } finally {
      setSectionFlowPending(false)
    }
  }

  async function confirmExecute() {
    if (!batch?.id) {
      return
    }
    setExecutePending(true)
    try {
      await api(`/student-promotions/batches/${batch.id}/execute`, {
        method: "POST",
        body: JSON.stringify(executeSectionScope ? { section: executeSectionScope } : {}),
        headers: { "Idempotency-Key": crypto.randomUUID() },
      })
      notifySuccess(
        executeSectionScope ? "This section was promoted successfully" : "Promotion executed successfully",
      )
      setExecuteOpen(false)
      setPreviewOpen(false)
      setExecuteSectionScope(null)
      await openBatch()
      await loadHistory()
    } catch (caught) {
      notifyApiFailure(caught, "Promotion execution failed")
    } finally {
      setExecutePending(false)
    }
  }

  async function loadHistory() {
    setHistoryLoading(true)
    try {
      const result = await api<{ batches: PromotionBatch[] }>("/student-promotions/batches/history")
      setHistory(result.batches)
    } catch (caught) {
      notifyApiFailure(caught, "Promotion history could not be loaded")
    } finally {
      setHistoryLoading(false)
    }
  }

  async function openHistoryBatch(id: string) {
    try {
      const result = await api<{ batch: PromotionBatch; items: Array<Record<string, unknown>> }>(
        `/student-promotions/batches/${id}`,
      )
      setHistoryDetail(result.batch)
      setHistoryItems(result.items)
    } catch (caught) {
      notifyApiFailure(caught, "Batch details could not be loaded")
    }
  }

  function openEdit(row: PromotionStudentRow) {
    setEditStudent(row)
    setEditForm({
      decision: row.decision,
      destinationGradeId: row.destinationGradeId ?? "",
      destinationSectionId: row.destinationSectionId ?? "",
      destinationRollNumber: row.destinationRollNumber ?? "",
      reason: row.reason ?? "",
    })
    if (batch?.id && row.destinationGradeId) {
      void (async () => {
        try {
          const stats = await api<SectionStat[]>(
            `/student-promotions/batches/${batch.id}/section-stats?gradeId=${row.destinationGradeId}&academicYearId=${destYearId}`,
          )
          setSectionStats(stats)
        } catch {
          setSectionStats([])
        }
      })()
    }
  }

  async function saveEdit() {
    if (!batch?.id || !editStudent) {
      return
    }
    try {
      await api(`/student-promotions/batches/${batch.id}/students/${editStudent.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          decision: editForm.decision,
          destinationGradeId: editForm.destinationGradeId || null,
          destinationSectionId: editForm.destinationSectionId || null,
          destinationRollNumber: editForm.destinationRollNumber || null,
          reason: editForm.reason || null,
        }),
      })
      notifySuccess("Promotion decision saved")
      setEditStudent(null)
      await refreshAfterMutation()
    } catch (caught) {
      notifyApiFailure(caught, "Could not save promotion decision")
    }
  }

  const yearOptions = academicYearSelectOptions(years)
  const gradeOptions = grades.map((g) => ({ value: g.id, label: g.name }))
  const sourceSectionOptions = sourceSections
    .filter((s) => !filters.sourceGradeId || s.gradeId === filters.sourceGradeId)
    .map((s) => ({
      value: s.id,
      label: sectionSelectLabel(s, grades),
    }))
  const destSectionOptions = destSections
    .filter((s) => !filters.destinationGradeId || s.gradeId === filters.destinationGradeId)
    .map((s) => ({
      value: s.id,
      label: sectionSelectLabel(s, grades),
    }))

  const canEdit = batch?.status === "preparing"

  return (
    <Tabs defaultValue="promotion" className="flex flex-col gap-4">
      <TabsList>
        <TabsTrigger value="promotion">Promotion</TabsTrigger>
        <TabsTrigger value="history" onClick={() => void loadHistory()}>
          History
        </TabsTrigger>
      </TabsList>

      <TabsContent value="promotion" className="flex flex-col gap-4">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Academic years</CardTitle>
            <CardDescription>
              Pick the year students are leaving and the next school year. Example: 2026–27 → 2027–28.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4 lg:flex-row">
            <SearchableSelect
              label="From academic year"
              value={sourceYearId}
              onChange={(value) => {
                setSourceYearId(value)
                setFilters((f) => ({ ...f, sourceGradeId: "", sourceSectionId: "" }))
                setSectionFlow({ sourceGradeId: "", sourceSectionId: "", destinationSectionId: "" })
              }}
              options={yearOptions}
              placeholder="Source year"
            />
            <SearchableSelect
              label="To academic year"
              value={destYearId}
              onChange={(value) => {
                setDestYearId(value)
                setSectionFlow((flow) => ({ ...flow, destinationSectionId: "" }))
              }}
              options={yearOptions.filter((y) => y.value !== sourceYearId)}
              placeholder="Destination year"
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Promote a class section</CardTitle>
            <CardDescription>
              Move every student in one section to the next class in the destination year. Students keep their school
              identity; only the academic year, class, section, and roll number change.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            {!sourceYearId || !destYearId ? (
              <p className="text-muted-foreground text-sm">Select both academic years to continue.</p>
            ) : (
              <>
                <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
                  <FilterSelect
                    label="Source class"
                    value={sectionFlow.sourceGradeId}
                    onChange={(value) =>
                      setSectionFlow({
                        sourceGradeId: value,
                        sourceSectionId: "",
                        destinationSectionId: "",
                      })
                    }
                    options={{
                      "": "Choose class",
                      ...Object.fromEntries(
                        orderedGrades
                          .filter((g) => g.status === "active")
                          .map((g) => [g.id, g.name]),
                      ),
                    }}
                  />
                  <FilterSelect
                    label="Source section"
                    value={sectionFlow.sourceSectionId}
                    onChange={(value) =>
                      setSectionFlow((flow) => ({ ...flow, sourceSectionId: value, destinationSectionId: "" }))
                    }
                    options={{
                      "": "Choose section",
                      ...Object.fromEntries(
                        sectionFlowSourceSections.map((s) => [s.id, sectionSelectLabel(s, grades)]),
                      ),
                    }}
                  />
                  <div className="flex flex-col gap-2">
                    <Label>Next class (automatic)</Label>
                    <div className="border-input bg-muted/40 flex h-9 items-center rounded-md border px-3 text-sm">
                      {sectionFlowNextGradeName ?? "Select a source class first"}
                    </div>
                  </div>
                  <FilterSelect
                    label="Destination section"
                    value={sectionFlow.destinationSectionId}
                    onChange={(value) =>
                      setSectionFlow((flow) => ({ ...flow, destinationSectionId: value }))
                    }
                    options={{
                      "": sectionFlowNextGradeId ? "Choose section" : "Set source class first",
                      ...Object.fromEntries(
                        sectionFlowDestSections.map((s) => [s.id, sectionSelectLabel(s, grades)]),
                      ),
                    }}
                  />
                </div>

                {sectionStudentCount !== null && sectionFlow.sourceSectionId ? (
                  <p className="text-muted-foreground text-sm">
                    {sectionStudentCount} student{sectionStudentCount === 1 ? "" : "s"} in this section will move to{" "}
                    {sectionFlowNextGradeName ?? "the next class"}.
                  </p>
                ) : null}

                {batch && canEdit ? (
                  <div className="flex flex-wrap gap-2">
                    <Button
                      type="button"
                      disabled={
                        sectionFlowPending ||
                        !sectionFlow.sourceGradeId ||
                        !sectionFlow.sourceSectionId ||
                        !sectionFlow.destinationSectionId ||
                        !sectionFlowNextGradeId ||
                        sectionStudentCount === 0
                      }
                      onClick={() => void prepareSectionFlow()}
                    >
                      Review & promote this section
                    </Button>
                  </div>
                ) : null}

                {!sectionFlowNextGradeId && sectionFlow.sourceGradeId ? (
                  <p className="text-destructive text-sm">
                    This class has no next class configured. Update class order in Academic Management.
                  </p>
                ) : null}
              </>
            )}
          </CardContent>
        </Card>

        {sectionFlow.sourceSectionId && students.length > 0 ? (
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base">Students in this section</CardTitle>
              <CardDescription>Roll numbers in the destination section are assigned automatically.</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              <PromotionStudentTable
                students={students}
                selected={selected}
                setSelected={setSelected}
                canEdit={!!canEdit}
                onEdit={openEdit}
              />
              {pagination.totalPages > 1 ? (
                <Pagination>
                  <PaginationContent>
                    <PaginationItem>
                      <PaginationPrevious
                        disabled={page <= 1 || loading}
                        onClick={() => setPage((p) => Math.max(1, p - 1))}
                      />
                    </PaginationItem>
                    <PaginationItem>
                      <span className="px-2 text-sm text-muted-foreground">
                        Page {pagination.page} of {pagination.totalPages}
                      </span>
                    </PaginationItem>
                    <PaginationItem>
                      <PaginationNext
                        disabled={page >= pagination.totalPages || loading}
                        onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
                      />
                    </PaginationItem>
                  </PaginationContent>
                </Pagination>
              ) : null}
            </CardContent>
          </Card>
        ) : null}

        <Collapsible>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <div>
                <CardTitle className="text-base">Advanced options</CardTitle>
                <CardDescription>
                  Individual decisions, retention, leavers, and school-wide promotion tools.
                </CardDescription>
              </div>
              <CollapsibleTrigger
                type="button"
                className={cn(buttonVariants({ variant: "outline", size: "sm" }), "gap-1")}
              >
                Show
                <IconChevronDown className="size-4" />
              </CollapsibleTrigger>
            </CardHeader>
            <CollapsibleContent>
              <CardContent className="flex flex-col gap-3 border-t pt-4">
                {overview ? (
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                    <OverviewCard title="Total in source year" value={overview.totalStudents} />
                    <OverviewCard title="Suggested for promotion" value={overview.suggestedForPromotion} />
                    <OverviewCard title="Retained" value={overview.retained} />
                    <OverviewCard title="Pending decision" value={overview.pendingDecision} />
                    <OverviewCard title="Ready to execute" value={overview.readyToExecute} />
                  </div>
                ) : null}

                {batch && canEdit ? (
                  <div className="flex flex-wrap gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => void runBulk({ decision: "promoted" })}
                      disabled={selected.size === 0}
                    >
                      Set promoted ({selected.size})
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => void runBulk({ decision: "retained" })}
                      disabled={selected.size === 0}
                    >
                      Set retained
                    </Button>
                    <Button type="button" variant="outline" size="sm" onClick={() => void autoAllocateSections()}>
                      <IconWand className="size-4" />
                      Suggest sections
                    </Button>
                    <Button type="button" variant="outline" size="sm" onClick={() => void autoRollNumbers()}>
                      <IconSparkles className="size-4" />
                      Suggest roll numbers
                    </Button>
                    <Button type="button" size="sm" onClick={() => void openPreview()}>
                      Preview & execute entire year
                    </Button>
                  </div>
                ) : null}

                <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
                  <FilterField label="Search">
                    <Input
                      placeholder="Name, ID, or roll number"
                      value={search}
                      onChange={(event) => setSearch(event.target.value)}
                    />
                  </FilterField>
                  <FilterSelect
                    label="Source class"
                    value={filters.sourceGradeId}
                    onChange={(value) => setFilters((f) => ({ ...f, sourceGradeId: value, sourceSectionId: "" }))}
                    options={{ "": "All classes", ...Object.fromEntries(gradeOptions.map((g) => [g.value, g.label])) }}
                  />
                  <FilterSelect
                    label="Source section"
                    value={filters.sourceSectionId}
                    onChange={(value) => setFilters((f) => ({ ...f, sourceSectionId: value }))}
                    options={{
                      "": "All sections",
                      ...Object.fromEntries(sourceSectionOptions.map((s) => [s.value, s.label])),
                    }}
                  />
                  <FilterSelect
                    label="Decision"
                    value={filters.decision}
                    onChange={(value) => setFilters((f) => ({ ...f, decision: value }))}
                    options={{
                      "": "All decisions",
                      ...Object.fromEntries(DECISIONS.map((d) => [d.value, d.label])),
                    }}
                  />
                  <FilterSelect
                    label="Destination class"
                    value={filters.destinationGradeId}
                    onChange={(value) =>
                      setFilters((f) => ({ ...f, destinationGradeId: value, destinationSectionId: "" }))
                    }
                    options={{ "": "All classes", ...Object.fromEntries(gradeOptions.map((g) => [g.value, g.label])) }}
                  />
                  <FilterSelect
                    label="Destination section"
                    value={filters.destinationSectionId}
                    onChange={(value) => setFilters((f) => ({ ...f, destinationSectionId: value }))}
                    options={{
                      "": "All sections",
                      ...Object.fromEntries(destSectionOptions.map((s) => [s.value, s.label])),
                    }}
                  />
                </div>

                {loading && students.length === 0 ? (
                  <p className="text-sm text-muted-foreground">Loading students…</p>
                ) : students.length === 0 ? (
                  <ListEmptyState title="No students" description="Choose academic years or adjust filters." />
                ) : (
                  <PromotionStudentTable
                    students={students}
                    selected={selected}
                    setSelected={setSelected}
                    canEdit={!!canEdit}
                    onEdit={openEdit}
                  />
                )}
              </CardContent>
            </CollapsibleContent>
          </Card>
        </Collapsible>
      </TabsContent>

      <TabsContent value="history">
        {historyLoading ? (
          <p className="text-sm text-muted-foreground">Loading history…</p>
        ) : history.length === 0 ? (
          <ListEmptyState title="No promotion batches" description="Completed promotion runs appear here." />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Source year</TableHead>
                <TableHead>Destination year</TableHead>
                <TableHead>Total</TableHead>
                <TableHead>Promoted</TableHead>
                <TableHead>Retained</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Executed</TableHead>
                <TableHead />
              </TableRow>
            </TableHeader>
            <TableBody>
              {history.map((row) => (
                <TableRow key={row.id}>
                  <TableCell>{row.sourceYearName}</TableCell>
                  <TableCell>{row.destinationYearName}</TableCell>
                  <TableCell>{row.totalStudents}</TableCell>
                  <TableCell>{row.countPromoted}</TableCell>
                  <TableCell>{row.countRetained}</TableCell>
                  <TableCell>
                    <StatusBadge value={row.status} />
                  </TableCell>
                  <TableCell className="text-muted-foreground text-sm">
                    {row.executedAt
                      ? formatDisplayDateTime(row.executedAt)
                      : row.executedByName ?? "-"}
                  </TableCell>
                  <TableCell>
                    <Button type="button" variant="ghost" size="sm" onClick={() => void openHistoryBatch(row.id)}>
                      View
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </TabsContent>

      <Sheet open={editStudent !== null} onOpenChange={(open) => !open && setEditStudent(null)}>
        <SheetContent className="overflow-y-auto sm:max-w-md">
          <SheetHeader>
            <SheetTitle>{editStudent?.displayName}</SheetTitle>
          </SheetHeader>
          {editStudent ? (
            <div className="flex flex-col gap-3 px-4 py-4">
              <p className="text-sm text-muted-foreground">
                Current: {editStudent.sourceGradeName} · {editStudent.sourceSectionName} · Roll{" "}
                {editStudent.sourceRollNumber}
              </p>
              <Label className="flex flex-col gap-1">
                Promotion decision
                <select
                  className="h-9 rounded-lg border bg-background px-2"
                  value={editForm.decision}
                  onChange={(event) => setEditForm((f) => ({ ...f, decision: event.target.value }))}
                >
                  {DECISIONS.map((d) => (
                    <option key={d.value} value={d.value}>
                      {d.label}
                    </option>
                  ))}
                </select>
              </Label>
              {editForm.decision === "promoted" || editForm.decision === "retained" ? (
                <>
                  <Label className="flex flex-col gap-1">
                    Destination class
                    <select
                      className="h-9 rounded-lg border bg-background px-2"
                      value={editForm.destinationGradeId}
                      onChange={(event) =>
                        setEditForm((f) => ({
                          ...f,
                          destinationGradeId: event.target.value,
                          destinationSectionId: "",
                        }))
                      }
                    >
                      <option value="">Select class</option>
                      {gradeOptions.map((g) => (
                        <option key={g.value} value={g.value}>
                          {g.label}
                        </option>
                      ))}
                    </select>
                  </Label>
                  <Label className="flex flex-col gap-1">
                    Destination section
                    <select
                      className="h-9 rounded-lg border bg-background px-2"
                      value={editForm.destinationSectionId}
                      onChange={(event) =>
                        setEditForm((f) => ({ ...f, destinationSectionId: event.target.value }))
                      }
                    >
                      <option value="">Select section</option>
                      {destSectionsForGrade.map((s) => (
                        <option key={s.id} value={s.id}>
                          {sectionSelectLabel(s, grades)}
                        </option>
                      ))}
                    </select>
                  </Label>
                  {sectionStats.length > 0 ? (
                    <ul className="text-muted-foreground text-xs">
                      {sectionStats.map((stat) => (
                        <li key={stat.sectionId}>
                          {stat.name}: {stat.currentOccupancy}/{stat.capacity} ({stat.remaining} remaining)
                        </li>
                      ))}
                    </ul>
                  ) : null}
                  <Label className="flex flex-col gap-1">
                    New roll number
                    <Input
                      value={editForm.destinationRollNumber}
                      onChange={(event) =>
                        setEditForm((f) => ({ ...f, destinationRollNumber: event.target.value }))
                      }
                    />
                  </Label>
                </>
              ) : null}
              <Label className="flex flex-col gap-1">
                Reason (optional)
                <textarea
                  className="min-h-20 w-full rounded-lg border bg-background px-3 py-2 text-sm"
                  value={editForm.reason}
                  onChange={(event) => setEditForm((f) => ({ ...f, reason: event.target.value }))}
                  rows={3}
                />
              </Label>
              {editStudent.validationErrors.length > 0 ? (
                <ul className="text-destructive text-sm">
                  {editStudent.validationErrors.map((err) => (
                    <li key={err}>{err}</li>
                  ))}
                </ul>
              ) : null}
            </div>
          ) : null}
          <SheetFooter>
            <Button type="button" variant="outline" onClick={() => setEditStudent(null)}>
              Cancel
            </Button>
            <Button type="button" onClick={() => void saveEdit()} disabled={!canEdit}>
              Save
            </Button>
          </SheetFooter>
        </SheetContent>
      </Sheet>

      <Sheet open={previewOpen} onOpenChange={setPreviewOpen}>
        <SheetContent className="w-full overflow-y-auto sm:max-w-2xl">
          <SheetHeader>
            <SheetTitle>Promotion preview</SheetTitle>
          </SheetHeader>
          {preview ? (
            <div className="flex flex-col gap-4 px-4 py-4">
              <div className="grid grid-cols-2 gap-2 text-sm sm:grid-cols-3">
                <span>Promoted: {preview.summary.promoted}</span>
                <span>Retained: {preview.summary.retained}</span>
                <span>Completed: {preview.summary.completed}</span>
                <span>Leaving: {preview.summary.leaving}</span>
                <span>Pending: {preview.summary.pending}</span>
                <span className="text-destructive">Errors: {preview.summary.errors}</span>
              </div>
              {preview.errors.length > 0 ? (
                <ul className="text-destructive text-sm">
                  {preview.errors.slice(0, 8).map((row) => (
                    <li key={row.studentId}>
                      {row.displayName}: {row.errors.join("; ")}
                    </li>
                  ))}
                </ul>
              ) : null}
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Student</TableHead>
                    <TableHead>Previous</TableHead>
                    <TableHead>New</TableHead>
                    <TableHead>Roll</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {preview.students.slice(0, 50).map((row) => (
                    <TableRow key={row.studentId}>
                      <TableCell>{row.displayName}</TableCell>
                      <TableCell className="text-sm">{row.previousClassSection}</TableCell>
                      <TableCell className="text-sm">{row.newClassSection}</TableCell>
                      <TableCell>{row.newRollNumber ?? "-"}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          ) : null}
          <SheetFooter>
            <Button type="button" variant="outline" onClick={() => setPreviewOpen(false)}>
              Back
            </Button>
            <Button
              type="button"
              disabled={!preview?.canExecute || !canEdit}
              onClick={() => {
                setPreviewOpen(false)
                setExecuteOpen(true)
              }}
            >
              <IconPlayerPlay className="size-4" />
              Confirm execution
            </Button>
          </SheetFooter>
        </SheetContent>
      </Sheet>

      <Sheet open={historyDetail !== null} onOpenChange={(open) => !open && setHistoryDetail(null)}>
        <SheetContent className="overflow-y-auto sm:max-w-lg">
          <SheetHeader>
            <SheetTitle>Promotion batch</SheetTitle>
          </SheetHeader>
          {historyDetail ? (
            <div className="flex flex-col gap-3 px-4 py-4 text-sm">
              <p>
                {historyDetail.sourceYearName} → {historyDetail.destinationYearName}
              </p>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Student</TableHead>
                    <TableHead>Decision</TableHead>
                    <TableHead>Roll</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {historyItems.map((item) => (
                    <TableRow key={String(item.studentId)}>
                      <TableCell>{String(item.displayName)}</TableCell>
                      <TableCell>{String(item.decision)}</TableCell>
                      <TableCell>{String(item.destinationRollNumber ?? "-")}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          ) : null}
        </SheetContent>
      </Sheet>

      <ConfirmDialog
        open={executeOpen}
        onOpenChange={setExecuteOpen}
        title={executeSectionScope ? "Promote this section?" : "Execute student promotion?"}
        description={
          executeSectionScope
            ? "Every prepared student in this section will be enrolled in the next academic year and class. Other sections in the batch stay unchanged until you promote them."
            : "This creates new academic placements for the destination year and records year-end outcomes on source enrollments. Historical data is preserved."
        }
        confirmLabel={executeSectionScope ? "Promote section" : "Execute promotion"}
        destructive={false}
        pending={executePending}
        onConfirm={() => void confirmExecute()}
      />
    </Tabs>
  )
}

function OverviewCard({ title, value }: { title: string; value: number }) {
  return (
    <Card>
      <CardContent className="pt-6">
        <p className="text-muted-foreground text-xs">{title}</p>
        <p className="text-2xl font-semibold tabular-nums">{value}</p>
      </CardContent>
    </Card>
  )
}

function FilterField({ label, children }: { label: string; children: React.ReactNode }) {
  const id = `promotion-filter-${label.replace(/\s+/g, "-").toLowerCase()}`
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id}>{label}</Label>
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
  const id = `promotion-filter-${label.replace(/\s+/g, "-").toLowerCase()}`
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id}>{label}</Label>
      <select
        id={id}
        className="border-input bg-background h-9 w-full rounded-md border px-3 text-sm"
        value={value}
        onChange={(event) => onChange(event.target.value)}
      >
        {Object.entries(options).map(([key, text]) => (
          <option key={key || "all"} value={key}>
            {text}
          </option>
        ))}
      </select>
    </div>
  )
}

function PromotionStudentTable({
  students,
  selected,
  setSelected,
  canEdit,
  onEdit,
}: {
  students: PromotionStudentRow[]
  selected: Set<string>
  setSelected: (value: Set<string>) => void
  canEdit: boolean
  onEdit: (row: PromotionStudentRow) => void
}) {
  const allSelected = students.length > 0 && students.every((s) => selected.has(s.id))
  return (
    <div className="overflow-x-auto">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="w-10">
              {canEdit ? (
                <input
                  type="checkbox"
                  checked={allSelected}
                  onChange={() => {
                    if (allSelected) {
                      setSelected(new Set())
                    } else {
                      setSelected(new Set(students.map((s) => s.id)))
                    }
                  }}
                />
              ) : null}
            </TableHead>
            <TableHead>Student</TableHead>
            <TableHead>Current class</TableHead>
            <TableHead>Section</TableHead>
            <TableHead>Roll</TableHead>
            <TableHead>Decision</TableHead>
            <TableHead>Destination</TableHead>
            <TableHead>New roll</TableHead>
            <TableHead>Status</TableHead>
            <TableHead />
          </TableRow>
        </TableHeader>
        <TableBody>
          {students.map((row) => (
            <TableRow key={row.id}>
              <TableCell>
                {canEdit ? (
                  <input
                    type="checkbox"
                    checked={selected.has(row.id)}
                    onChange={() => {
                      const next = new Set(selected)
                      if (next.has(row.id)) {
                        next.delete(row.id)
                      } else {
                        next.add(row.id)
                      }
                      setSelected(next)
                    }}
                  />
                ) : null}
              </TableCell>
              <TableCell>
                <div className="flex items-center gap-2">
                  <Avatar className="size-8">
                    <AvatarImage src={row.photoUrl ?? undefined} alt="" />
                    <AvatarFallback>{initials(row.displayName)}</AvatarFallback>
                  </Avatar>
                  <div>
                    <p className="font-medium">{row.displayName}</p>
                    <p className="text-muted-foreground text-xs">{row.studentNumber}</p>
                  </div>
                </div>
              </TableCell>
              <TableCell>{row.sourceGradeName}</TableCell>
              <TableCell>{row.sourceSectionName}</TableCell>
              <TableCell>{row.sourceRollNumber}</TableCell>
              <TableCell>
                <StatusBadge value={row.decision} />
              </TableCell>
              <TableCell className="text-sm">
                {row.destinationGradeName && row.destinationSectionName
                  ? `${row.destinationGradeName} · ${row.destinationSectionName}`
                  : row.decision === "completed"
                    ? "Completed"
                    : row.decision === "leaving_school"
                      ? "Leaving"
                      : "-"}
              </TableCell>
              <TableCell>{row.destinationRollNumber ?? "-"}</TableCell>
              <TableCell>
                <StatusBadge value={row.itemStatus} />
              </TableCell>
              <TableCell>
                {canEdit ? (
                  <Button type="button" variant="ghost" size="sm" onClick={() => onEdit(row)}>
                    Edit
                  </Button>
                ) : null}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  )
}