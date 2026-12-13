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
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { BackendRequiredBanner } from "@/features/admission-management/backend-required-banner"
import { useAdmissionApiAvailability } from "@/features/admission-management/use-admission-api-availability"
import { EnrollmentReviewPanel } from "@/features/student-management/enrollment-review-panel"
import {
  listEnrollmentActivity,
  listEnrollmentPending,
  listEnrolledFromAdmissions,
} from "@/lib/admissions/api"
import type {
  AdmissionApplicationListItem,
  EnrolledAdmissionListItem,
  EnrollmentActivityItem,
  PaginationMeta,
} from "@/lib/admissions/types"
import { formatDisplayDate, formatDisplayDateTime } from "@/lib/format-display-date"
import { notifyApiFailure } from "@/lib/notify"

const TAB_VALUES = ["pending", "enrolled", "history"] as const
type EnrollmentTab = (typeof TAB_VALUES)[number]

function parseTab(value: string | null): EnrollmentTab {
  if (value && TAB_VALUES.includes(value as EnrollmentTab)) {
    return value as EnrollmentTab
  }
  return "pending"
}

function portalLabel(status: string | null | undefined) {
  if (status === "active") {
    return "Active"
  }
  if (status === "not_provisioned") {
    return "Not provisioned"
  }
  return status ?? "—"
}

export function EnrollmentManager({ initialTab }: { initialTab?: string }) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const tab = parseTab(initialTab ?? searchParams.get("tab"))
  const applicationId = searchParams.get("applicationId")

  const { state: apiState, refresh: refreshApiProbe } = useAdmissionApiAvailability()
  const apiAvailable = apiState === "available"

  const [pending, setPending] = useState<AdmissionApplicationListItem[]>([])
  const [enrolled, setEnrolled] = useState<EnrolledAdmissionListItem[]>([])
  const [history, setHistory] = useState<EnrollmentActivityItem[]>([])
  const [pagination, setPagination] = useState<PaginationMeta>({
    page: 1,
    pageSize: 20,
    total: 0,
    totalPages: 1,
  })
  const [loading, setLoading] = useState(false)
  const [search, setSearch] = useState("")
  const [debouncedSearch, setDebouncedSearch] = useState("")
  const [page, setPage] = useState(1)
  const [sheetOpen, setSheetOpen] = useState(Boolean(applicationId))

  const setTab = useCallback(
    (next: string) => {
      const params = new URLSearchParams(searchParams.toString())
      params.set("tab", next)
      params.delete("applicationId")
      router.replace(`/student-management/enrollment?${params.toString()}`, { scroll: false })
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
  }, [debouncedSearch, tab])

  const load = useCallback(async () => {
    if (!apiAvailable) {
      setPending([])
      setEnrolled([])
      setHistory([])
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
      if (tab === "pending") {
        const response = await listEnrollmentPending(params)
        setPending(response.items)
        setPagination(response.pagination)
      } else if (tab === "enrolled") {
        const response = await listEnrolledFromAdmissions(params)
        setEnrolled(response.items)
        setPagination(response.pagination)
      } else {
        const response = await listEnrollmentActivity(params)
        setHistory(response.items)
        setPagination(response.pagination)
      }
    } catch (e) {
      notifyApiFailure(e, "Could not load enrollment data.")
    } finally {
      setLoading(false)
    }
  }, [apiAvailable, tab, page, debouncedSearch])

  useEffect(() => {
    if (apiState !== "loading") {
      void load()
    }
  }, [load, apiState])

  useEffect(() => {
    setSheetOpen(Boolean(applicationId))
  }, [applicationId])

  const openPending = (id: string) => {
    const params = new URLSearchParams(searchParams.toString())
    params.set("applicationId", id)
    router.replace(`/student-management/enrollment?${params.toString()}`, { scroll: false })
    setSheetOpen(true)
  }

  const filters = (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      <div className="space-y-1.5 sm:col-span-2 lg:col-span-1">
        <Label htmlFor="enrollment-search">Search</Label>
        <Input
          id="enrollment-search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Application, student, parent…"
        />
      </div>
    </div>
  )

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <p className="text-muted-foreground text-sm">
        Enrollment connects accepted admission applications to student records using existing student creation services.
        Accepting an application does not automatically enroll a student or create portal access.
      </p>
      {!apiAvailable && apiState !== "loading" ? <BackendRequiredBanner feature="admission enrollment" /> : null}
      <div className="flex justify-end">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => {
            void refreshApiProbe()
            void load()
          }}
        >
          <IconRefresh className="size-4" />
          Refresh
        </Button>
      </div>
      <Tabs value={tab} onValueChange={setTab} className="min-w-0 gap-4">
        <TabsList>
          <TabsTrigger value="pending">Pending enrollment</TabsTrigger>
          <TabsTrigger value="enrolled">Enrolled</TabsTrigger>
          <TabsTrigger value="history">Enrollment history</TabsTrigger>
        </TabsList>
        {filters}
        <TabsContent value="pending" className="mt-0">
          {apiState === "loading" || loading ? (
            <p className="text-sm text-muted-foreground">Loading…</p>
          ) : !apiAvailable ? (
            <ListEmptyState title="No pending enrollments" description="Enrollment APIs are not available yet." size="md" />
          ) : pending.length === 0 ? (
            <ListEmptyState
              title="No accepted applications awaiting enrollment"
              description="Accepted applications from Admission Management will appear here for class assignment and confirmation."
              size="md"
            />
          ) : (
            <PendingTable rows={pending} onOpen={openPending} />
          )}
        </TabsContent>
        <TabsContent value="enrolled" className="mt-0">
          {loading ? (
            <p className="text-sm text-muted-foreground">Loading…</p>
          ) : !apiAvailable ? (
            <ListEmptyState title="No enrolled students" description="Enrollment APIs are not available yet." size="md" />
          ) : enrolled.length === 0 ? (
            <ListEmptyState title="No students enrolled via admissions yet" size="md" />
          ) : (
            <EnrolledTable rows={enrolled} />
          )}
        </TabsContent>
        <TabsContent value="history" className="mt-0">
          {loading ? (
            <p className="text-sm text-muted-foreground">Loading…</p>
          ) : !apiAvailable ? (
            <ListEmptyState title="No history" description="Enrollment APIs are not available yet." size="md" />
          ) : history.length === 0 ? (
            <ListEmptyState title="No enrollment history" size="md" />
          ) : (
            <HistoryTable rows={history} />
          )}
        </TabsContent>
      </Tabs>
      <PaginationBar page={page} pagination={pagination} onPage={setPage} />
      <Sheet
        open={sheetOpen}
        onOpenChange={(next) => {
          setSheetOpen(next)
          if (!next) {
            const params = new URLSearchParams(searchParams.toString())
            params.delete("applicationId")
            router.replace(`/student-management/enrollment?${params.toString()}`, { scroll: false })
          }
        }}
      >
        <SheetContent className="flex w-full flex-col gap-0 overflow-y-auto sm:max-w-xl">
          <SheetHeader className="border-b px-6 py-4 pr-12">
            <SheetTitle>Enroll student</SheetTitle>
            <SheetDescription>
              Review application data, edit student details for the ERP record, assign class and section, link a parent
              account, and confirm enrollment.
            </SheetDescription>
          </SheetHeader>
          <div className="px-6 py-4">
            {applicationId && apiAvailable ? (
              <EnrollmentReviewPanel
                applicationId={applicationId}
                onEnrolled={() => {
                  setSheetOpen(false)
                  const params = new URLSearchParams(searchParams.toString())
                  params.delete("applicationId")
                  params.set("tab", "enrolled")
                  router.replace(`/student-management/enrollment?${params.toString()}`, { scroll: false })
                  void load()
                }}
              />
            ) : (
              <p className="text-muted-foreground text-sm">Select an accepted application from the pending list.</p>
            )}
          </div>
        </SheetContent>
      </Sheet>
    </div>
  )
}

function PendingTable({
  rows,
  onOpen,
}: {
  rows: AdmissionApplicationListItem[]
  onOpen: (id: string) => void
}) {
  return (
    <div className="overflow-x-auto rounded-md border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Application</TableHead>
            <TableHead>Student</TableHead>
            <TableHead>Parent</TableHead>
            <TableHead>Academic year</TableHead>
            <TableHead>Class</TableHead>
            <TableHead>Accepted</TableHead>
            <TableHead>Status</TableHead>
            <TableHead className="text-right">Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row) => (
            <TableRow key={row.id}>
              <TableCell className="font-mono text-xs">{row.applicationNumber}</TableCell>
              <TableCell>{[row.applicantFirstName, row.applicantLastName].filter(Boolean).join(" ")}</TableCell>
              <TableCell className="text-muted-foreground text-xs">{row.parentName ?? "—"}</TableCell>
              <TableCell>{row.academicYearName ?? "—"}</TableCell>
              <TableCell>{row.gradeName ?? "—"}</TableCell>
              <TableCell className="text-muted-foreground text-xs">
                {formatDisplayDateTime(row.acceptedAt ?? row.submittedAt)}
              </TableCell>
              <TableCell className="capitalize text-xs">{row.status}</TableCell>
              <TableCell className="text-right">
                <Button type="button" size="sm" variant="outline" onClick={() => onOpen(row.id)}>
                  Review
                </Button>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  )
}

function EnrolledTable({ rows }: { rows: EnrolledAdmissionListItem[] }) {
  return (
    <div className="overflow-x-auto rounded-md border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Student</TableHead>
            <TableHead>Admission no.</TableHead>
            <TableHead>Year</TableHead>
            <TableHead>Class</TableHead>
            <TableHead>Section</TableHead>
            <TableHead>Parent</TableHead>
            <TableHead>Enrolled</TableHead>
            <TableHead>Portal</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row) => (
            <TableRow key={row.id}>
              <TableCell>
                {row.enrollment?.studentId ? (
                  <Link
                    href={`/student-management/directory/${row.enrollment.studentId}`}
                    className="text-primary underline-offset-4 hover:underline"
                  >
                    {row.enrollment.studentName}
                  </Link>
                ) : (
                  [row.applicantFirstName, row.applicantLastName].filter(Boolean).join(" ")
                )}
              </TableCell>
              <TableCell className="font-mono text-xs">{row.enrollment?.admissionNumber ?? "—"}</TableCell>
              <TableCell>{row.academicYearName ?? "—"}</TableCell>
              <TableCell>{row.gradeName ?? "—"}</TableCell>
              <TableCell>{row.enrollment?.sectionName ?? "—"}</TableCell>
              <TableCell className="text-muted-foreground text-xs">{row.enrollment?.parentName ?? row.parentName ?? "—"}</TableCell>
              <TableCell className="text-muted-foreground text-xs">
                {formatDisplayDate(row.enrollment?.enrolledOn ?? row.enrollment?.enrolledAt)}
              </TableCell>
              <TableCell className="text-xs">
                S: {portalLabel(row.enrollment?.studentPortalStatus)} · P:{" "}
                {portalLabel(row.enrollment?.parentPortalStatus)}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  )
}

function HistoryTable({ rows }: { rows: EnrollmentActivityItem[] }) {
  return (
    <div className="overflow-x-auto rounded-md border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Application</TableHead>
            <TableHead>Student</TableHead>
            <TableHead>Action</TableHead>
            <TableHead>Details</TableHead>
            <TableHead>When</TableHead>
            <TableHead>Admin</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row) => (
            <TableRow key={row.id}>
              <TableCell className="font-mono text-xs">{row.applicationNumber}</TableCell>
              <TableCell>{row.studentName}</TableCell>
              <TableCell className="text-xs">{row.kind.replace(/_/g, " ")}</TableCell>
              <TableCell className="max-w-xs truncate text-xs">{row.summary}</TableCell>
              <TableCell className="text-muted-foreground text-xs">{formatDisplayDateTime(row.createdAt)}</TableCell>
              <TableCell className="text-muted-foreground text-xs">{row.actorLabel ?? "—"}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  )
}

function PaginationBar({
  page,
  pagination,
  onPage,
}: {
  page: number
  pagination: PaginationMeta
  onPage: (page: number) => void
}) {
  if (pagination.totalPages <= 1) {
    return null
  }
  return (
    <Pagination>
      <PaginationContent>
        <PaginationItem>
          <PaginationPrevious disabled={page <= 1} onClick={() => onPage(Math.max(1, page - 1))} />
        </PaginationItem>
        <PaginationItem>
          <span className="text-muted-foreground px-2 text-sm">
            Page {pagination.page} of {pagination.totalPages}
          </span>
        </PaginationItem>
        <PaginationItem>
          <PaginationNext
            disabled={page >= pagination.totalPages}
            onClick={() => onPage(Math.min(pagination.totalPages, page + 1))}
          />
        </PaginationItem>
      </PaginationContent>
    </Pagination>
  )
}