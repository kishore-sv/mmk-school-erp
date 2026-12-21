"use client"

import Link from "next/link"
import { useCallback, useEffect, useState } from "react"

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
import { notifyApiFailure, notifySuccess } from "@/lib/notify"
import { IconDownload, IconLayoutGrid, IconPlus, IconTable } from "@tabler/icons-react"

import {
  DirectorySortMenu,
  PARENT_DIRECTORY_SORT_OPTIONS,
  splitDirectorySort,
} from "@/components/directory-sort-menu"

import { DownloadRecordsDialog } from "../people-import-export/download-records-dialog"
import { AddParentSheet } from "./add-parent-sheet"
import type { ParentListItem } from "./parent-types"

const VIEW_KEY = "parent-directory-view"
const SORT_KEY = "parent-directory-sort"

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

export function ParentDirectory() {
  const [parents, setParents] = useState<ParentListItem[]>([])
  const [pagination, setPagination] = useState<PaginationMeta>({
    page: 1,
    pageSize: 20,
    total: 0,
    totalPages: 1,
  })
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState("")
  const [debouncedSearch, setDebouncedSearch] = useState("")
  const [status, setStatus] = useState("active")
  const [page, setPage] = useState(1)
  const [view, setView] = useState<"table" | "grid">("table")
  const [sheetOpen, setSheetOpen] = useState(false)
  const [downloadOpen, setDownloadOpen] = useState(false)
  const [archiveId, setArchiveId] = useState<string | null>(null)
  const [archivePending, setArchivePending] = useState(false)
  const [sortKey, setSortKey] = useState("name:asc")

  useEffect(() => {
    const stored = localStorage.getItem(VIEW_KEY)
    if (stored === "table" || stored === "grid") {
      setView(stored)
    }
    const storedSort = localStorage.getItem(SORT_KEY)
    if (storedSort && PARENT_DIRECTORY_SORT_OPTIONS.some((o) => o.value === storedSort)) {
      setSortKey(storedSort)
    }
  }, [])

  useEffect(() => {
    const handle = window.setTimeout(() => setDebouncedSearch(search.trim()), 350)
    return () => window.clearTimeout(handle)
  }, [search])

  useEffect(() => {
    setPage(1)
  }, [debouncedSearch, status, sortKey])

  const loadParents = useCallback(async () => {
    setLoading(true)
    try {
      const params = new URLSearchParams()
      params.set("page", String(page))
      params.set("pageSize", "20")
      if (debouncedSearch) {
        params.set("q", debouncedSearch)
      }
      if (status) {
        params.set("status", status)
      }
      const { sort, direction } = splitDirectorySort(sortKey)
      params.set("sort", sort)
      params.set("direction", direction)
      const result = await api<{ parents: ParentListItem[]; pagination: PaginationMeta }>(
        `/parents?${params.toString()}`,
      )
      setParents(result.parents)
      setPagination(result.pagination)
    } catch (caught) {
      notifyApiFailure(caught, "Parents could not be loaded")
    } finally {
      setLoading(false)
    }
  }, [page, debouncedSearch, status, sortKey])

  useEffect(() => {
    void loadParents()
  }, [loadParents])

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
      await api(`/parents/${archiveId}/archive`, { method: "POST", body: "{}" })
      notifySuccess("Parent archived")
      setArchiveId(null)
      await loadParents()
    } catch (caught) {
      notifyApiFailure(caught, "Parent was not archived")
    } finally {
      setArchivePending(false)
    }
  }

  const archiveTarget = parents.find((p) => p.id === archiveId)
  const emptyFiltered = Boolean(debouncedSearch || status !== "active")

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h2 className="font-heading text-xl font-semibold tracking-tight">Parents & guardians</h2>
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="secondary" onClick={() => setDownloadOpen(true)}>
            <IconDownload data-icon="inline-start" />
            Download parents
          </Button>
          <Button type="button" onClick={() => setSheetOpen(true)}>
            <IconPlus data-icon="inline-start" />
            Add parent
          </Button>
        </div>
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        <FilterField label="Search">
          <Input
            placeholder="Name, phone, linked student…"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </FilterField>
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
          options={PARENT_DIRECTORY_SORT_OPTIONS}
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
            <p className="text-sm text-muted-foreground">Loading parents…</p>
          ) : parents.length === 0 ? (
            <ListEmptyState
              title={emptyFiltered ? "No parents match these filters" : "No parents yet"}
              description={
                emptyFiltered
                  ? "Try a different search or status."
                  : "Add your first parent or guardian record."
              }
              illustrationSrc="/illustrations/student_directory_empty.png"
              size="sm"
              className="py-12"
            />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Parent/guardian</TableHead>
                  <TableHead>Phone</TableHead>
                  <TableHead>Linked students</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {parents.map((parent) => (
                  <TableRow key={parent.id}>
                    <TableCell>
                      <Link
                        href={`/parent-management/directory/${parent.id}`}
                        className="flex items-center gap-2 font-medium hover:underline"
                      >
                        <Avatar size="sm">
                          {parent.photoUrl ? <AvatarImage src={parent.photoUrl} alt="" /> : null}
                          <AvatarFallback>{initials(parent.fullName)}</AvatarFallback>
                        </Avatar>
                        <span>
                          {parent.fullName}
                          <span className="block text-xs font-normal text-muted-foreground">
                            {parent.portalLoginUsername ?? "No portal login"}
                          </span>
                        </span>
                      </Link>
                    </TableCell>
                    <TableCell>
                      <span className="block">{parent.phone}</span>
                      {parent.email ? <span className="text-xs text-muted-foreground">{parent.email}</span> : null}
                    </TableCell>
                    <TableCell>
                      {parent.linkedStudentCount === 0
                        ? "-"
                        : parent.linkedStudentsPreview.map((s) => s.studentName).join(", ")}
                      {parent.linkedStudentCount > parent.linkedStudentsPreview.length ? (
                        <span className="text-xs text-muted-foreground"> +more</span>
                      ) : null}
                    </TableCell>
                    <TableCell>
                      <StatusBadge value={parent.status} />
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          nativeButton={false}
                          render={<Link href={`/parent-management/directory/${parent.id}`} />}
                        >
                          View
                        </Button>
                        {parent.status !== "archived" ? (
                          <Button variant="ghost" size="sm" onClick={() => setArchiveId(parent.id)}>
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
            <p className="text-sm text-muted-foreground">Loading parents…</p>
          ) : parents.length === 0 ? (
            <ListEmptyState
              title={emptyFiltered ? "No parents match these filters" : "No parents yet"}
              description={
                emptyFiltered
                  ? "Try a different search or status."
                  : "Add your first parent or guardian record."
              }
              illustrationSrc="/illustrations/student_directory_empty.png"
              size="sm"
              className="py-12"
            />
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {parents.map((parent) => (
                <Card key={parent.id}>
                  <CardContent className="flex flex-col gap-3 pt-6">
                    <Link href={`/parent-management/directory/${parent.id}`} className="flex items-center gap-3">
                      <Avatar size="lg">
                        {parent.photoUrl ? <AvatarImage src={parent.photoUrl} alt="" /> : null}
                        <AvatarFallback>{initials(parent.fullName)}</AvatarFallback>
                      </Avatar>
                      <div>
                        <p className="font-medium">{parent.fullName}</p>
                        <p className="text-xs text-muted-foreground">
                          {parent.portalLoginUsername ?? "No portal login"}
                        </p>
                      </div>
                    </Link>
                    <p className="text-sm text-muted-foreground">{parent.phone}</p>
                    <p className="text-sm text-muted-foreground">
                      {parent.linkedStudentCount} linked student{parent.linkedStudentCount === 1 ? "" : "s"}
                    </p>
                    <ParentCardActions parent={parent} onArchive={() => setArchiveId(parent.id)} />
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
              Page {pagination.page} of {pagination.totalPages} ({pagination.total} parents)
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

      <AddParentSheet open={sheetOpen} onOpenChange={setSheetOpen} onCreated={() => void loadParents()} />
      <DownloadRecordsDialog kind="parent" open={downloadOpen} onOpenChange={setDownloadOpen} />

      <ConfirmDialog
        open={archiveId !== null}
        onOpenChange={(open) => !open && setArchiveId(null)}
        title="Archive parent?"
        description={
          archiveTarget
            ? `${archiveTarget.fullName} will be archived. Student links remain in history but this profile is inactive.`
            : "This parent will be archived."
        }
        confirmLabel="Archive"
        pending={archivePending}
        onConfirm={confirmArchive}
      />
    </div>
  )
}

function ParentCardActions({ parent, onArchive }: { parent: ParentListItem; onArchive: () => void }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <StatusBadge value={parent.status} />
      <div className="flex gap-2">
        <Button
          variant="outline"
          size="sm"
          nativeButton={false}
          render={<Link href={`/parent-management/directory/${parent.id}`} />}
        >
          View
        </Button>
        {parent.status !== "archived" ? (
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