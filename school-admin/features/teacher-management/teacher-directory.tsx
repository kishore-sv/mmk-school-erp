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
import { formatDisplayDate } from "@/lib/format-display-date"
import { notifyApiFailure, notifySuccess } from "@/lib/notify"
import { IconDownload, IconLayoutGrid, IconPlus, IconTable, IconUpload } from "@tabler/icons-react"

import {
  DirectorySortMenu,
  splitDirectorySort,
  TEACHER_DIRECTORY_SORT_OPTIONS,
} from "@/components/directory-sort-menu"

import { sectionSelectLabel, type AcademicYear, type Grade, type Section } from "../student-management/student-types"
import { BulkImportSheet } from "../people-import-export/bulk-import-sheet"
import { DownloadRecordsDialog } from "../people-import-export/download-records-dialog"
import { AddTeacherSheet } from "./add-teacher-sheet"
import {
  employmentStatusLabels,
  employmentTypeLabels,
  type Department,
  type TeacherListItem,
} from "./teacher-types"

type SubjectOption = { id: string; name: string; code: string }

const VIEW_KEY = "teacher-directory-view"
const SORT_KEY = "teacher-directory-sort"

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

export function TeacherDirectory() {
  const [years, setYears] = useState<AcademicYear[]>([])
  const [grades, setGrades] = useState<Grade[]>([])
  const [sections, setSections] = useState<Section[]>([])
  const [subjects, setSubjects] = useState<SubjectOption[]>([])
  const [departments, setDepartments] = useState<Department[]>([])
  const [teachers, setTeachers] = useState<TeacherListItem[]>([])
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
  const [departmentId, setDepartmentId] = useState("")
  const [employmentType, setEmploymentType] = useState("")
  const [employmentStatus, setEmploymentStatus] = useState("")
  const [subjectId, setSubjectId] = useState("")
  const [assignedSectionId, setAssignedSectionId] = useState("")
  const [classTeacherSectionId, setClassTeacherSectionId] = useState("")
  const [status, setStatus] = useState("active")
  const [page, setPage] = useState(1)
  const [view, setView] = useState<"table" | "grid">("table")
  const [sheetOpen, setSheetOpen] = useState(false)
  const [importOpen, setImportOpen] = useState(false)
  const [downloadOpen, setDownloadOpen] = useState(false)
  const [archiveId, setArchiveId] = useState<string | null>(null)
  const [archivePending, setArchivePending] = useState(false)
  const [sortKey, setSortKey] = useState("name:asc")

  const departmentOptions = useMemo(
    () => ({
      "": "All departments",
      ...Object.fromEntries(departments.filter((d) => d.status === "active").map((d) => [d.id, d.name])),
    }),
    [departments],
  )

  const sectionOptions = useMemo(
    () => ({
      "": "All classes",
      ...Object.fromEntries(sections.map((s) => [s.id, sectionSelectLabel(s, grades)])),
    }),
    [sections, grades],
  )

  useEffect(() => {
    const stored = localStorage.getItem(VIEW_KEY)
    if (stored === "table" || stored === "grid") {
      setView(stored)
    }
    const storedSort = localStorage.getItem(SORT_KEY)
    if (storedSort && TEACHER_DIRECTORY_SORT_OPTIONS.some((o) => o.value === storedSort)) {
      setSortKey(storedSort)
    }
  }, [])

  useEffect(() => {
    const handle = window.setTimeout(() => setDebouncedSearch(search.trim()), 350)
    return () => window.clearTimeout(handle)
  }, [search])

  useEffect(() => {
    setPage(1)
  }, [
    debouncedSearch,
    academicYearId,
    departmentId,
    employmentType,
    employmentStatus,
    subjectId,
    assignedSectionId,
    classTeacherSectionId,
    status,
    sortKey,
  ])

  const loadTeachers = useCallback(async () => {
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
      if (departmentId) {
        params.set("departmentId", departmentId)
      }
      if (employmentType) {
        params.set("employmentType", employmentType)
      }
      if (employmentStatus) {
        params.set("employmentStatus", employmentStatus)
      }
      if (subjectId) {
        params.set("subjectId", subjectId)
      }
      if (assignedSectionId) {
        params.set("assignedSectionId", assignedSectionId)
      }
      if (classTeacherSectionId) {
        params.set("classTeacherSectionId", classTeacherSectionId)
      }
      if (status) {
        params.set("status", status)
      }
      const { sort, direction } = splitDirectorySort(sortKey)
      params.set("sort", sort)
      params.set("direction", direction)
      const result = await api<{
        teachers: TeacherListItem[]
        pagination: PaginationMeta
        academicYearId?: string
      }>(`/teachers?${params.toString()}`)
      setTeachers(result.teachers)
      setPagination(result.pagination)
      if (!academicYearId && result.academicYearId) {
        setAcademicYearId(result.academicYearId)
      }
    } catch (caught) {
      notifyApiFailure(caught, "Teachers could not be loaded")
    } finally {
      setLoading(false)
    }
  }, [
    page,
    debouncedSearch,
    academicYearId,
    departmentId,
    employmentType,
    employmentStatus,
    subjectId,
    assignedSectionId,
    classTeacherSectionId,
    status,
    sortKey,
  ])

  useEffect(() => {
    void loadTeachers()
  }, [loadTeachers])

  useEffect(() => {
    void (async () => {
      try {
        const [departmentsResult, yearsResult, gradesResult, subjectsResult] = await Promise.all([
          api<{ departments: Department[] }>("/departments"),
          api<{ academicYears: AcademicYear[] }>("/academic-years"),
          api<{ grades: Grade[] }>("/grades"),
          api<{ subjects: SubjectOption[] }>("/subjects"),
        ])
        setDepartments(departmentsResult.departments)
        setYears(yearsResult.academicYears)
        setGrades(gradesResult.grades)
        setSubjects(subjectsResult.subjects)
        const active = yearsResult.academicYears.find((y) => y.status === "active")
        if (active && !academicYearId) {
          setAcademicYearId(active.id)
        }
      } catch {
        // filters are optional; list load will surface errors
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
      await api(`/teachers/${archiveId}/archive`, { method: "POST", body: "{}" })
      notifySuccess("Teacher archived")
      setArchiveId(null)
      await loadTeachers()
    } catch (caught) {
      notifyApiFailure(caught, "Teacher was not archived")
    } finally {
      setArchivePending(false)
    }
  }

  const archiveTarget = teachers.find((t) => t.id === archiveId)
  const emptyFiltered = Boolean(
    debouncedSearch ||
      departmentId ||
      employmentType ||
      employmentStatus ||
      subjectId ||
      assignedSectionId ||
      classTeacherSectionId ||
      status !== "active",
  )

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h2 className="font-heading text-xl font-semibold tracking-tight">Teachers</h2>
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="secondary" onClick={() => setImportOpen(true)}>
            <IconUpload data-icon="inline-start" />
            Bulk import
          </Button>
          <Button type="button" variant="secondary" onClick={() => setDownloadOpen(true)}>
            <IconDownload data-icon="inline-start" />
            Download teachers
          </Button>
          <Button type="button" onClick={() => setSheetOpen(true)}>
            <IconPlus data-icon="inline-start" />
            Add teacher
          </Button>
        </div>
      </div>

      <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        <FilterField label="Search">
          <Input
            placeholder="Name, employee ID, email…"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </FilterField>
        <FilterSelect
          label="Academic year"
          value={academicYearId}
          onChange={(value) => {
            setAcademicYearId(value)
            setAssignedSectionId("")
            setClassTeacherSectionId("")
          }}
          options={academicYearSelectRecord(years)}
        />
        <FilterSelect label="Department" value={departmentId} onChange={setDepartmentId} options={departmentOptions} />
        <FilterSelect
          label="Subject"
          value={subjectId}
          onChange={setSubjectId}
          options={{ "": "All subjects", ...Object.fromEntries(subjects.map((s) => [s.id, s.name])) }}
        />
        <FilterSelect
          label="Class assigned"
          value={assignedSectionId}
          onChange={setAssignedSectionId}
          options={sectionOptions}
        />
        <FilterSelect
          label="Class teacher for"
          value={classTeacherSectionId}
          onChange={setClassTeacherSectionId}
          options={sectionOptions}
        />
        <FilterSelect
          label="Employment type"
          value={employmentType}
          onChange={setEmploymentType}
          options={{ "": "All types", ...employmentTypeLabels }}
        />
        <FilterSelect
          label="Employment status"
          value={employmentStatus}
          onChange={setEmploymentStatus}
          options={{ "": "All statuses", ...employmentStatusLabels }}
        />
        <FilterSelect
          label="Record status"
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
          options={TEACHER_DIRECTORY_SORT_OPTIONS}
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
            <p className="text-sm text-muted-foreground">Loading teachers…</p>
          ) : teachers.length === 0 ? (
            <ListEmptyState
              title={emptyFiltered ? "No teachers match these filters" : "No teachers yet"}
              description={
                emptyFiltered
                  ? "Try a different search or filter."
                  : "Add your first teacher to start building the directory."
              }
              illustrationSrc="/illustrations/student_directory_empty.png"
              size="sm"
              className="py-12"
            />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Teacher</TableHead>
                  <TableHead>Employee ID</TableHead>
                  <TableHead>Department</TableHead>
                  <TableHead>Employment</TableHead>
                  <TableHead>Joined</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {teachers.map((teacher) => (
                  <TableRow key={teacher.id}>
                    <TableCell>
                      <Link
                        href={`/teacher-management/directory/${teacher.id}`}
                        className="flex items-center gap-2 font-medium hover:underline"
                      >
                        <Avatar size="sm">
                          {teacher.photoUrl ? <AvatarImage src={teacher.photoUrl} alt="" /> : null}
                          <AvatarFallback>{initials(teacher.displayName)}</AvatarFallback>
                        </Avatar>
                        <span>
                          {teacher.displayName}
                          <span className="block text-xs font-normal text-muted-foreground">
                            {teacher.staffNumber} · {teacher.designation}
                          </span>
                        </span>
                      </Link>
                    </TableCell>
                    <TableCell>{teacher.employeeId}</TableCell>
                    <TableCell>{teacher.departmentName ?? "-"}</TableCell>
                    <TableCell>
                      <span className="block">{employmentTypeLabels[teacher.employmentType] ?? teacher.employmentType}</span>
                      <span className="text-xs text-muted-foreground">
                        {employmentStatusLabels[teacher.employmentStatus] ?? teacher.employmentStatus}
                      </span>
                    </TableCell>
                    <TableCell>{formatDisplayDate(teacher.joiningDate)}</TableCell>
                    <TableCell>
                      <StatusBadge value={teacher.status} />
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          nativeButton={false}
                          render={<Link href={`/teacher-management/directory/${teacher.id}`} />}
                        >
                          View
                        </Button>
                        {teacher.status !== "archived" ? (
                          <Button variant="ghost" size="sm" onClick={() => setArchiveId(teacher.id)}>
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
            <p className="text-sm text-muted-foreground">Loading teachers…</p>
          ) : teachers.length === 0 ? (
            <ListEmptyState
              title={emptyFiltered ? "No teachers match these filters" : "No teachers yet"}
              description={
                emptyFiltered
                  ? "Try a different search or filter."
                  : "Add your first teacher to start building the directory."
              }
              illustrationSrc="/illustrations/student_directory_empty.png"
              size="sm"
              className="py-12"
            />
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {teachers.map((teacher) => (
                <Card key={teacher.id} className="overflow-hidden">
                  <CardContent className="flex flex-col gap-3 pt-6">
                    <Link href={`/teacher-management/directory/${teacher.id}`} className="flex items-center gap-3">
                      <Avatar size="lg">
                        {teacher.photoUrl ? <AvatarImage src={teacher.photoUrl} alt="" /> : null}
                        <AvatarFallback>{initials(teacher.displayName)}</AvatarFallback>
                      </Avatar>
                      <div>
                        <p className="font-medium leading-tight">{teacher.displayName}</p>
                        <p className="text-xs text-muted-foreground">
                          {teacher.staffNumber} · {teacher.employeeId}
                        </p>
                      </div>
                    </Link>
                    <div className="text-sm text-muted-foreground">
                      <p>{teacher.departmentName ?? "No department"}</p>
                      <p>{teacher.workEmail}</p>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <StatusBadge value={teacher.status} />
                      <div className="flex gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          nativeButton={false}
                          render={<Link href={`/teacher-management/directory/${teacher.id}`} />}
                        >
                          View
                        </Button>
                        {teacher.status !== "archived" ? (
                          <Button variant="ghost" size="sm" onClick={() => setArchiveId(teacher.id)}>
                            Archive
                          </Button>
                        ) : null}
                      </div>
                    </div>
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
              Page {pagination.page} of {pagination.totalPages} ({pagination.total} teachers)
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

      <AddTeacherSheet open={sheetOpen} onOpenChange={setSheetOpen} onCreated={() => void loadTeachers()} />
      <BulkImportSheet
        kind="teacher"
        open={importOpen}
        onOpenChange={setImportOpen}
        onCompleted={() => void loadTeachers()}
      />
      <DownloadRecordsDialog kind="teacher" open={downloadOpen} onOpenChange={setDownloadOpen} />

      <ConfirmDialog
        open={archiveId !== null}
        onOpenChange={(open) => !open && setArchiveId(null)}
        title="Archive teacher?"
        description={
          archiveTarget
            ? `${archiveTarget.displayName} will be archived. Their portal account will be disabled.`
            : "This teacher will be archived."
        }
        confirmLabel="Archive"
        pending={archivePending}
        onConfirm={confirmArchive}
      />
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