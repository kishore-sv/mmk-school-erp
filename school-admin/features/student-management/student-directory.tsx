"use client"

import Link from "next/link"
import { useCallback, useEffect, useMemo, useState } from "react"

import { ConfirmDialog } from "@/components/confirm-dialog"
import { ListEmptyState } from "@/components/list-empty-state"
import { StatusBadge } from "@/components/status-badge"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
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
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { academicYearSelectRecord } from "@/lib/academic-year-select-label"
import { api } from "@/lib/api"
import { notifyApiFailure, notifySuccess } from "@/lib/notify"
import { IconDownload, IconLayoutGrid, IconPlus, IconTable, IconUpload } from "@tabler/icons-react"

import {
  DirectorySortMenu,
  splitDirectorySort,
  STUDENT_DIRECTORY_SORT_OPTIONS,
} from "@/components/directory-sort-menu"

import { BulkImportSheet } from "../people-import-export/bulk-import-sheet"
import { DownloadRecordsDialog } from "../people-import-export/download-records-dialog"
import { AddStudentSheet } from "./add-student-sheet"
import { sectionSelectLabel, type AcademicYear, type Grade, type Section, type StudentListItem } from "./student-types"

const VIEW_KEY = "student-directory-view"
const SORT_KEY = "student-directory-sort"

type PaginationMeta = {
  page: number
  pageSize: number
  total: number
  totalPages: number
}

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("")
}

export function StudentDirectory() {
  const [years, setYears] = useState<AcademicYear[]>([])
  const [grades, setGrades] = useState<Grade[]>([])
  const [sections, setSections] = useState<Section[]>([])
  const [students, setStudents] = useState<StudentListItem[]>([])
  const [pagination, setPagination] = useState<PaginationMeta>({
    page: 1,
    pageSize: 20,
    total: 0,
    totalPages: 1,
  })
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState("")
  const [debouncedSearch, setDebouncedSearch] = useState("")
  const [academicYearId, setAcademicYearId] = useState("")
  const [gradeId, setGradeId] = useState("")
  const [sectionId, setSectionId] = useState("")
  const [status, setStatus] = useState("active")
  const [page, setPage] = useState(1)
  const [view, setView] = useState<"table" | "grid">("table")
  const [sheetOpen, setSheetOpen] = useState(false)
  const [importOpen, setImportOpen] = useState(false)
  const [downloadOpen, setDownloadOpen] = useState(false)
  const [archiveId, setArchiveId] = useState<string | null>(null)
  const [archivePending, setArchivePending] = useState(false)
  const [sortKey, setSortKey] = useState("roll:asc")

  const filteredSections = useMemo(
    () => sections.filter((s) => (!gradeId ? true : s.gradeId === gradeId)),
    [sections, gradeId],
  )

  useEffect(() => {
    const stored = localStorage.getItem(VIEW_KEY)
    if (stored === "table" || stored === "grid") {
      setView(stored)
    }
    const storedSort = localStorage.getItem(SORT_KEY)
    if (storedSort && STUDENT_DIRECTORY_SORT_OPTIONS.some((o) => o.value === storedSort)) {
      setSortKey(storedSort)
    }
  }, [])

  useEffect(() => {
    const handle = window.setTimeout(() => setDebouncedSearch(search.trim()), 350)
    return () => window.clearTimeout(handle)
  }, [search])

  useEffect(() => {
    setPage(1)
  }, [debouncedSearch, academicYearId, gradeId, sectionId, status, sortKey])

  const loadStudents = useCallback(async () => {
    setLoading(true)
    try {
      const params = new URLSearchParams()
      params.set("page", String(page))
      params.set("pageSize", "20")
      if (debouncedSearch) {
        params.set("q", debouncedSearch)
      }
      if (academicYearId) {
        params.set("academicYearId", academicYearId)
      }
      if (gradeId) {
        params.set("gradeId", gradeId)
      }
      if (sectionId) {
        params.set("sectionId", sectionId)
      }
      if (status) {
        params.set("status", status)
      }
      const { sort, direction } = splitDirectorySort(sortKey)
      params.set("sort", sort)
      params.set("direction", direction)
      const result = await api<{
        students: StudentListItem[]
        pagination: PaginationMeta
        academicYearId: string
      }>(`/students?${params.toString()}`)
      setStudents(result.students)
      setPagination(result.pagination)
      if (!academicYearId) {
        setAcademicYearId(result.academicYearId)
      }
    } catch (caught) {
      notifyApiFailure(caught, "Students could not be loaded")
    } finally {
      setLoading(false)
    }
  }, [page, debouncedSearch, academicYearId, gradeId, sectionId, status, sortKey])

  useEffect(() => {
    void loadStudents()
  }, [loadStudents])

  useEffect(() => {
    void (async () => {
      try {
        const [yearsResult, gradesResult] = await Promise.all([
          api<{ academicYears: AcademicYear[] }>("/academic-years"),
          api<{ grades: Grade[] }>("/grades"),
        ])
        setYears(yearsResult.academicYears)
        setGrades(gradesResult.grades)
        const active = yearsResult.academicYears.find((y) => y.status === "active")
        if (active && !academicYearId) {
          setAcademicYearId(active.id)
        }
      } catch (caught) {
        notifyApiFailure(caught, "Filters could not be loaded")
      }
    })()
  }, [academicYearId])

  useEffect(() => {
    if (!academicYearId) {
      return
    }
    void api<{ sections: Section[] }>(`/sections?academicYearId=${encodeURIComponent(academicYearId)}`)
      .then((result) => setSections(result.sections))
      .catch(() => undefined)
  }, [academicYearId])

  function changeView(next: string) {
    if (next !== "table" && next !== "grid") {
      return
    }
    setView(next)
    localStorage.setItem(VIEW_KEY, next)
  }

  async function confirmArchive() {
    if (!archiveId) {
      return
    }
    setArchivePending(true)
    try {
      await api(`/students/${archiveId}/archive`, { method: "POST", body: "{}" })
      notifySuccess("Student archived")
      setArchiveId(null)
      await loadStudents()
    } catch (caught) {
      notifyApiFailure(caught, "Student was not archived")
    } finally {
      setArchivePending(false)
    }
  }

  const archiveTarget = students.find((s) => s.id === archiveId)
  const emptyFiltered = Boolean(debouncedSearch || gradeId || sectionId || status !== "active")

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h2 className="font-heading text-xl font-semibold tracking-tight">Students</h2>
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="secondary" onClick={() => setImportOpen(true)}>
            <IconUpload data-icon="inline-start" />
            Bulk import
          </Button>
          <Button type="button" variant="secondary" onClick={() => setDownloadOpen(true)}>
            <IconDownload data-icon="inline-start" />
            Download students
          </Button>
          <Button type="button" onClick={() => setSheetOpen(true)}>
            <IconPlus data-icon="inline-start" />
            Add student
          </Button>
        </div>
      </div>

      <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-5">
        <FilterField label="Search">
          <Input
            placeholder="Name, student no., roll…"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </FilterField>
        <FilterSelect
          label="Academic year"
          value={academicYearId}
          onChange={(value) => {
            setAcademicYearId(value)
            setGradeId("")
            setSectionId("")
          }}
          options={academicYearSelectRecord(years)}
        />
        <FilterSelect
          label="Grade"
          value={gradeId}
          onChange={(value) => {
            setGradeId(value)
            setSectionId("")
          }}
          options={{ "": "All grades", ...Object.fromEntries(grades.map((g) => [g.id, g.name])) }}
        />
        <FilterSelect
          label="Section"
          value={sectionId}
          onChange={setSectionId}
          options={{
            "": "All sections",
            ...Object.fromEntries(filteredSections.map((s) => [s.id, sectionSelectLabel(s, grades)])),
          }}
        />
        <FilterSelect
          label="Status"
          value={status}
          onChange={setStatus}
          options={{
            active: "Active",
            inactive: "Inactive",
            archived: "Archived",
          }}
        />
      </div>

      <div className="flex justify-end">
        <DirectorySortMenu
          value={sortKey}
          options={STUDENT_DIRECTORY_SORT_OPTIONS}
          onChange={(next) => {
            setSortKey(next)
            localStorage.setItem(SORT_KEY, next)
          }}
        />
      </div>

      <Tabs value={view} onValueChange={changeView}>
        <TabsList>
          <TabsTrigger value="table">
            <IconTable className="size-4" />
            Table
          </TabsTrigger>
          <TabsTrigger value="grid">
            <IconLayoutGrid className="size-4" />
            Grid
          </TabsTrigger>
        </TabsList>

        <TabsContent value="table" className="mt-4">
          {loading ? (
            <p className="text-sm text-muted-foreground">Loading students…</p>
          ) : students.length === 0 ? (
            <ListEmptyState
              title={emptyFiltered ? "No students match these filters" : "No students yet"}
              description={
                emptyFiltered
                  ? "Try a different search, academic year, grade, or status."
                  : "Register your first student for this academic year."
              }
              illustrationSrc="/illustrations/student_directory_empty.png"
              size="sm"
              className="py-12"
            />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Student</TableHead>
                  <TableHead>Roll</TableHead>
                  <TableHead>Class</TableHead>
                  <TableHead>Parent/guardian</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {students.map((student) => (
                  <TableRow key={student.id}>
                    <TableCell>
                      <Link
                        href={`/student-management/directory/${student.id}`}
                        className="flex items-center gap-2 font-medium hover:underline"
                      >
                        <Avatar size="sm">
                          {student.photoUrl ? <AvatarImage src={student.photoUrl} alt="" /> : null}
                          <AvatarFallback>{initials(student.displayName)}</AvatarFallback>
                        </Avatar>
                        <span>
                          {student.displayName}
                          <span className="block text-xs font-normal text-muted-foreground">
                            {student.portalLoginUsername ?? "No portal login"}
                          </span>
                        </span>
                      </Link>
                    </TableCell>
                    <TableCell>{student.placement?.rollNumber ?? "-"}</TableCell>
                    <TableCell>
                      {student.gradeName} · {student.sectionName}
                    </TableCell>
                    <TableCell>
                      <span className="block">{student.primaryGuardianName ?? "-"}</span>
                      {student.primaryGuardianPhone ? (
                        <span className="text-xs text-muted-foreground">{student.primaryGuardianPhone}</span>
                      ) : null}
                    </TableCell>
                    <TableCell>
                      <StatusBadge value={student.status} />
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          nativeButton={false}
                          render={<Link href={`/student-management/directory/${student.id}`} />}
                        >
                          View
                        </Button>
                        {student.status !== "archived" ? (
                          <Button variant="ghost" size="sm" onClick={() => setArchiveId(student.id)}>
                            Archive
                          </Button>
                        ) : null}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </TabsContent>

        <TabsContent value="grid" className="mt-4">
          {loading ? (
            <p className="text-sm text-muted-foreground">Loading students…</p>
          ) : students.length === 0 ? (
            <ListEmptyState
              title={emptyFiltered ? "No students match these filters" : "No students yet"}
              description={
                emptyFiltered
                  ? "Try a different search, academic year, grade, or status."
                  : "Register your first student for this academic year."
              }
              illustrationSrc="/illustrations/student_directory_empty.png"
              size="sm"
              className="py-12"
            />
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {students.map((student) => (
                <Card key={student.id} className="overflow-hidden">
                  <CardContent className="flex flex-col gap-3 pt-6">
                    <Link href={`/student-management/directory/${student.id}`} className="flex items-center gap-3">
                      <Avatar size="lg">
                        {student.photoUrl ? <AvatarImage src={student.photoUrl} alt="" /> : null}
                        <AvatarFallback>{initials(student.displayName)}</AvatarFallback>
                      </Avatar>
                      <div>
                        <p className="font-medium leading-tight">{student.displayName}</p>
                        <p className="text-xs text-muted-foreground">
                          {student.portalLoginUsername ?? "No portal login"}
                        </p>
                      </div>
                    </Link>
                    <div className="text-sm text-muted-foreground">
                      <p>
                        Roll {student.placement?.rollNumber ?? "-"} · {student.gradeName} {student.sectionName}
                      </p>
                      {student.primaryGuardianName ? (
                        <p>
                          Parent/guardian: {student.primaryGuardianName}
                        </p>
                      ) : null}
                    </div>
                    <WorkRow student={student} onArchive={() => setArchiveId(student.id)} />
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>
      </Tabs>

      <Pagination>
        <PaginationContent>
          <PaginationItem>
            <PaginationPrevious
              disabled={page <= 1 || loading}
              onClick={() => setPage((current) => Math.max(1, current - 1))}
            />
          </PaginationItem>
          <PaginationItem>
            <span className="px-2 text-sm text-muted-foreground">
              Page {pagination.page} of {pagination.totalPages} ({pagination.total} students)
            </span>
          </PaginationItem>
          <PaginationItem>
            <PaginationNext
              disabled={page >= pagination.totalPages || loading}
              onClick={() => setPage((current) => Math.min(pagination.totalPages, current + 1))}
            />
          </PaginationItem>
        </PaginationContent>
      </Pagination>

      <AddStudentSheet open={sheetOpen} onOpenChange={setSheetOpen} onCreated={() => void loadStudents()} />
      <BulkImportSheet
        kind="student"
        open={importOpen}
        onOpenChange={setImportOpen}
        onCompleted={() => void loadStudents()}
      />
      <DownloadRecordsDialog kind="student" open={downloadOpen} onOpenChange={setDownloadOpen} />

      <ConfirmDialog
        open={archiveId !== null}
        onOpenChange={(open) => !open && setArchiveId(null)}
        title="Archive student?"
        description={
          archiveTarget
            ? `${archiveTarget.displayName} will be archived. Their portal account will be disabled and active enrollment marked archived.`
            : "This student will be archived."
        }
        confirmLabel="Archive"
        pending={archivePending}
        onConfirm={confirmArchive}
      />
    </div>
  )
}

function WorkRow({ student, onArchive }: { student: StudentListItem; onArchive: () => void }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <StatusBadge value={student.status} />
      <div className="flex gap-2">
        <Button
          variant="outline"
          size="sm"
          nativeButton={false}
          render={<Link href={`/student-management/directory/${student.id}`} />}
        >
          View
        </Button>
        {student.status !== "archived" ? (
          <Button variant="ghost" size="sm" onClick={onArchive}>
            Archive
          </Button>
        ) : null}
      </div>
    </div>
  )
}

function FilterField({ label, children }: { label: string; children: React.ReactNode }) {
  const id = `filter-${label.replace(/\s+/g, "-").toLowerCase()}`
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
  const id = `filter-${label.replace(/\s+/g, "-").toLowerCase()}`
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