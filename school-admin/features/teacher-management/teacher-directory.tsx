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
import { api } from "@/lib/api"
import { formatDisplayDate } from "@/lib/format-display-date"
import { notifyApiFailure, notifySuccess } from "@/lib/notify"
import { IconLayoutGrid, IconPlus, IconTable } from "@tabler/icons-react"

import { AddTeacherSheet } from "./add-teacher-sheet"
import {
  employmentStatusLabels,
  employmentTypeLabels,
  type Department,
  type TeacherListItem,
} from "./teacher-types"

const VIEW_KEY = "teacher-directory-view"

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
  const [departmentId, setDepartmentId] = useState("")
  const [employmentType, setEmploymentType] = useState("")
  const [employmentStatus, setEmploymentStatus] = useState("")
  const [status, setStatus] = useState("active")
  const [page, setPage] = useState(1)
  const [view, setView] = useState<"table" | "grid">("table")
  const [sheetOpen, setSheetOpen] = useState(false)
  const [archiveId, setArchiveId] = useState<string | null>(null)
  const [archivePending, setArchivePending] = useState(false)

  const departmentOptions = useMemo(
    () => ({
      "": "All departments",
      ...Object.fromEntries(departments.filter((d) => d.status === "active").map((d) => [d.id, d.name])),
    }),
    [departments],
  )

  useEffect(() => {
    const stored = localStorage.getItem(VIEW_KEY)
    if (stored === "table" || stored === "grid") {
      setView(stored)
    }
  }, [])

  useEffect(() => {
    const handle = window.setTimeout(() => setDebouncedSearch(search.trim()), 350)
    return () => window.clearTimeout(handle)
  }, [search])

  useEffect(() => {
    setPage(1)
  }, [debouncedSearch, departmentId, employmentType, employmentStatus, status])

  const loadTeachers = useCallback(async () => {
    setLoading(true)
    try {
      const params = new URLSearchParams()
      params.set("page", String(page))
      params.set("pageSize", "20")
      if (debouncedSearch) {
        params.set("q", debouncedSearch)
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
      if (status) {
        params.set("status", status)
      }
      params.set("sort", "name")
      const result = await api<{ teachers: TeacherListItem[]; pagination: PaginationMeta }>(
        `/teachers?${params.toString()}`,
      )
      setTeachers(result.teachers)
      setPagination(result.pagination)
    } catch (caught) {
      notifyApiFailure(caught, "Teachers could not be loaded")
    } finally {
      setLoading(false)
    }
  }, [page, debouncedSearch, departmentId, employmentType, employmentStatus, status])

  useEffect(() => {
    void loadTeachers()
  }, [loadTeachers])

  useEffect(() => {
    void api<{ departments: Department[] }>("/departments")
      .then((result) => setDepartments(result.departments))
      .catch(() => undefined)
  }, [])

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
  const emptyFiltered = Boolean(debouncedSearch || departmentId || employmentType || employmentStatus || status !== "active")

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h2 className="font-heading text-xl font-semibold tracking-tight">Teachers</h2>
        <Button type="button" onClick={() => setSheetOpen(true)}>
          <IconPlus data-icon="inline-start" />
          Add teacher
        </Button>
      </div>

      <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-5">
        <FilterField label="Search">
          <Input
            placeholder="Name, employee ID, email…"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </FilterField>
        <FilterSelect label="Department" value={departmentId} onChange={setDepartmentId} options={departmentOptions} />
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