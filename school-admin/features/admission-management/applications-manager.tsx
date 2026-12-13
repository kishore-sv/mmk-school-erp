"use client"

import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { useCallback, useEffect, useState } from "react"
import { IconRefresh } from "@tabler/icons-react"

import { ListEmptyState } from "@/components/list-empty-state"
import { Button } from "@/components/ui/button"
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
import { ApplicationStatusBadge } from "@/features/admission-management/application-status-badge"
import { BackendRequiredBanner } from "@/features/admission-management/backend-required-banner"
import { useAdmissionApiAvailability } from "@/features/admission-management/use-admission-api-availability"
import { academicYearSelectLabel } from "@/lib/academic-year-select-label"
import { listAdmissionApplications } from "@/lib/admissions/api"
import type { AdmissionApplicationListItem, ApplicationStatus, PaginationMeta } from "@/lib/admissions/types"
import { api } from "@/lib/api"
import { formatDisplayDateTime } from "@/lib/format-display-date"
import { notifyApiFailure } from "@/lib/notify"

type AcademicYear = { id: string; name: string; code: string; status: string }
type Grade = { id: string; name: string; code: string }

const TAB_VALUES = ["all", "submitted", "under_review", "correction_required", "accepted", "rejected", "history"] as const
type ApplicationsTabId = (typeof TAB_VALUES)[number]

const TAB_STATUS: Record<ApplicationsTabId, ApplicationStatus[] | "history"> = {
  all: [],
  submitted: ["submitted"],
  under_review: ["under_review"],
  correction_required: ["correction_required"],
  accepted: ["accepted"],
  rejected: ["rejected"],
  history: "history",
}

function parseTab(value: string | null): ApplicationsTabId {
  if (value && TAB_VALUES.includes(value as ApplicationsTabId)) {
    return value as ApplicationsTabId
  }
  return "all"
}

function applicantName(row: AdmissionApplicationListItem) {
  return [row.applicantFirstName, row.applicantLastName].filter(Boolean).join(" ")
}

export function ApplicationsManager({ initialTab }: { initialTab?: string }) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const tab = parseTab(initialTab ?? searchParams.get("tab"))
  const { state: apiState, refresh: refreshApiProbe } = useAdmissionApiAvailability()
  const apiAvailable = apiState === "available"

  const [years, setYears] = useState<AcademicYear[]>([])
  const [grades, setGrades] = useState<Grade[]>([])
  const [items, setItems] = useState<AdmissionApplicationListItem[]>([])
  const [pagination, setPagination] = useState<PaginationMeta>({
    page: 1,
    pageSize: 20,
    total: 0,
    totalPages: 1,
  })
  const [loading, setLoading] = useState(false)
  const [search, setSearch] = useState("")
  const [debouncedSearch, setDebouncedSearch] = useState("")
  const [academicYearId, setAcademicYearId] = useState("")
  const [gradeId, setGradeId] = useState("")
  const [statusFilter, setStatusFilter] = useState("")
  const [submittedFrom, setSubmittedFrom] = useState("")
  const [submittedTo, setSubmittedTo] = useState("")
  const [page, setPage] = useState(1)

  const setTab = useCallback(
    (next: string) => {
      const params = new URLSearchParams(searchParams.toString())
      params.set("tab", next)
      router.replace(`/admission-management/applications?${params.toString()}`, { scroll: false })
      setPage(1)
    },
    [router, searchParams],
  )

  useEffect(() => {
    const handle = window.setTimeout(() => setDebouncedSearch(search.trim()), 350)
    return () => window.clearTimeout(handle)
  }, [search])

  useEffect(() => {
    setPage(1)
  }, [debouncedSearch, academicYearId, gradeId, statusFilter, submittedFrom, submittedTo, tab])

  useEffect(() => {
    void (async () => {
      try {
        const [yearRows, gradeRows] = await Promise.all([
          api<{ academicYears: AcademicYear[] }>("/academic-years"),
          api<{ grades: Grade[] }>("/grades"),
        ])
        setYears(yearRows.academicYears ?? [])
        setGrades(gradeRows.grades ?? [])
      } catch {
        /* filters still work without reference data */
      }
    })()
  }, [])

  const load = useCallback(async () => {
    if (!apiAvailable) {
      setItems([])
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
      if (academicYearId) {
        params.set("academicYearId", academicYearId)
      }
      if (gradeId) {
        params.set("gradeId", gradeId)
      }
      if (submittedFrom) {
        params.set("submittedFrom", submittedFrom)
      }
      if (submittedTo) {
        params.set("submittedTo", submittedTo)
      }
      const tabFilter = TAB_STATUS[tab]
      if (tabFilter === "history") {
        params.set("history", "true")
      } else if (tabFilter.length > 0) {
        params.set("status", tabFilter.join(","))
      } else if (statusFilter) {
        params.set("status", statusFilter)
      }
      const response = await listAdmissionApplications(params)
      setItems(response.items)
      setPagination(response.pagination)
    } catch (e) {
      notifyApiFailure(e, "Could not load applications.")
      setItems([])
    } finally {
      setLoading(false)
    }
  }, [apiAvailable, page, debouncedSearch, academicYearId, gradeId, statusFilter, submittedFrom, submittedTo, tab])

  useEffect(() => {
    if (apiState !== "loading") {
      void load()
    }
  }, [load, apiState])

  const filters = (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <div className="space-y-1.5 sm:col-span-2 lg:col-span-1">
        <Label htmlFor="app-search">Search</Label>
        <Input
          id="app-search"
          placeholder="Name, application no., parent contact"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          disabled={!apiAvailable}
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="app-year">Academic year</Label>
        <select
          id="app-year"
          className="border-input bg-background h-9 w-full rounded-md border px-3 text-sm"
          value={academicYearId}
          onChange={(e) => setAcademicYearId(e.target.value)}
          disabled={!apiAvailable}
        >
          <option value="">All years</option>
          {years.map((y) => (
            <option key={y.id} value={y.id}>
              {academicYearSelectLabel(y)}
            </option>
          ))}
        </select>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="app-class">Applied class</Label>
        <select
          id="app-class"
          className="border-input bg-background h-9 w-full rounded-md border px-3 text-sm"
          value={gradeId}
          onChange={(e) => setGradeId(e.target.value)}
          disabled={!apiAvailable}
        >
          <option value="">All classes</option>
          {grades.map((g) => (
            <option key={g.id} value={g.id}>
              {g.name}
            </option>
          ))}
        </select>
      </div>
      {tab === "all" ? (
        <div className="space-y-1.5">
          <Label htmlFor="app-status">Status</Label>
          <select
            id="app-status"
            className="border-input bg-background h-9 w-full rounded-md border px-3 text-sm"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            disabled={!apiAvailable}
          >
            <option value="">All statuses</option>
            <option value="draft">Draft</option>
            <option value="submitted">Submitted</option>
            <option value="under_review">Under review</option>
            <option value="correction_required">Correction required</option>
            <option value="accepted">Accepted</option>
            <option value="rejected">Rejected</option>
            <option value="withdrawn">Withdrawn</option>
            <option value="enrolled">Enrolled</option>
          </select>
        </div>
      ) : null}
      <div className="space-y-1.5">
        <Label htmlFor="app-from">Submitted from</Label>
        <Input id="app-from" type="date" value={submittedFrom} onChange={(e) => setSubmittedFrom(e.target.value)} disabled={!apiAvailable} />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="app-to">Submitted to</Label>
        <Input id="app-to" type="date" value={submittedTo} onChange={(e) => setSubmittedTo(e.target.value)} disabled={!apiAvailable} />
      </div>
    </div>
  )

  const table = (() => {
    if (apiState === "loading") {
      return <p className="text-sm text-muted-foreground">Checking admission APIs…</p>
    }
    if (!apiAvailable) {
      return (
        <ListEmptyState
          title="No applications to show"
          description="Admission application APIs are not available in this environment."
          size="md"
        />
      )
    }
    if (loading && items.length === 0) {
      return <p className="text-sm text-muted-foreground">Loading applications…</p>
    }
    if (items.length === 0) {
      return (
        <ListEmptyState
          title="No applications match your filters"
          description="Submitted applications from the public admissions portal will appear here."
          size="md"
        />
      )
    }
    return (
      <>
        <div className="overflow-x-auto rounded-md border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Application</TableHead>
                <TableHead>Applicant</TableHead>
                <TableHead className="hidden md:table-cell">Class</TableHead>
                <TableHead className="hidden lg:table-cell">Parent contact</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="hidden md:table-cell">Payment</TableHead>
                <TableHead className="hidden sm:table-cell">Submitted</TableHead>
                <TableHead className="w-24"> </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((row) => (
                <TableRow key={row.id}>
                  <TableCell className="font-mono text-xs">{row.applicationNumber}</TableCell>
                  <TableCell>{applicantName(row)}</TableCell>
                  <TableCell className="hidden md:table-cell">{row.gradeName ?? "—"}</TableCell>
                  <TableCell className="hidden lg:table-cell text-muted-foreground text-xs">
                    {[row.parentPhone, row.parentEmail].filter(Boolean).join(" · ") || "—"}
                  </TableCell>
                  <TableCell>
                    <ApplicationStatusBadge status={row.status} />
                    {row.correctionOverdue ? (
                      <span className="text-muted-foreground block text-xs">Overdue</span>
                    ) : null}
                  </TableCell>
                  <TableCell className="hidden md:table-cell text-xs capitalize">
                    {row.paymentStatus?.replaceAll("_", " ") ?? "—"}
                  </TableCell>
                  <TableCell className="hidden sm:table-cell text-muted-foreground text-xs">
                    {formatDisplayDateTime(row.submittedAt)}
                  </TableCell>
                  <TableCell>
                    <Button variant="ghost" size="sm" nativeButton={false} render={<Link href={`/admission-management/applications/${row.id}`} />}>
                      View
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
        {pagination.totalPages > 1 ? (
          <Pagination className="mt-4">
            <PaginationContent>
              <PaginationItem>
                <PaginationPrevious
                  disabled={page <= 1 || loading}
                  onClick={() => setPage((current) => Math.max(1, current - 1))}
                />
              </PaginationItem>
              <PaginationItem>
                <span className="text-muted-foreground px-2 text-sm">
                  Page {pagination.page} of {pagination.totalPages}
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
        ) : null}
      </>
    )
  })()

  return (
    <div className="flex min-w-0 flex-col gap-4">
      {!apiAvailable && apiState !== "loading" ? <BackendRequiredBanner feature="admission applications" /> : null}
      <div className="flex flex-wrap items-center justify-end gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => {
            void refreshApiProbe()
            void load()
          }}
          disabled={apiState === "loading"}
        >
          <IconRefresh className="size-4" />
          Refresh
        </Button>
      </div>
      <Tabs value={tab} onValueChange={setTab} className="min-w-0 gap-4">
        <TabsList className="h-auto w-full flex-wrap justify-start">
          <TabsTrigger value="all">All applications</TabsTrigger>
          <TabsTrigger value="submitted">Submitted</TabsTrigger>
          <TabsTrigger value="under_review">Under review</TabsTrigger>
          <TabsTrigger value="correction_required">Correction required</TabsTrigger>
          <TabsTrigger value="accepted">Accepted</TabsTrigger>
          <TabsTrigger value="rejected">Rejected</TabsTrigger>
          <TabsTrigger value="history">History</TabsTrigger>
        </TabsList>
        {TAB_VALUES.map((tabId) => (
          <TabsContent key={tabId} value={tabId} className="mt-0 space-y-4">
            {filters}
            {table}
          </TabsContent>
        ))}
      </Tabs>
    </div>
  )
}