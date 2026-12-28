"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import { ConfirmDialog } from "@/components/confirm-dialog"
import { ListEmptyState } from "@/components/list-empty-state"
import { StatusBadge } from "@/components/status-badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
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
  SheetDescription,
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
import { useAcademicScope } from "@/features/examination/use-academic-scope"
import { api } from "@/lib/api"
import { academicYearSelectLabel } from "@/lib/academic-year-select-label"
import { notifyApiFailure, notifySuccess } from "@/lib/notify"

import type { PaginationMeta, RouteListItem } from "./transport-types"

type StudentRow = {
  enrollmentId: string
  studentId: string
  displayName: string
  admissionNumber: string
  rollNumber: string
  gradeName: string
  sectionName: string
  primaryGuardianName: string | null
  assignment: {
    id: string
    routeId: string
    routeCode: string | null
    routeName: string | null
    vehicleRegistration: string | null
    pickupStopName: string | null
    dropStopName: string | null
    remarks: string | null
  } | null
}

type RouteOptions = {
  route: { id: string; routeCode: string; routeName: string }
  vehicles: Array<{ id: string; registrationNumber: string; vehicleName: string | null; vehicleType: string }>
  pickupStops: Array<{ id: string; stopName: string; arrivalTimeDisplay: string }>
  dropStops: Array<{ id: string; stopName: string; arrivalTimeDisplay: string }>
}

type Summary = {
  totalStudents: number
  assignedStudents: number
  unassignedStudents: number
  availableRoutes: number
}

const ALL_SECTIONS = "__all__"

export function GradeWiseBusStudents() {
  const scope = useAcademicScope()
  const [sectionFilter, setSectionFilter] = useState(ALL_SECTIONS)
  const [students, setStudents] = useState<StudentRow[]>([])
  const [pagination, setPagination] = useState<PaginationMeta>({ page: 1, pageSize: 25, total: 0, totalPages: 1 })
  const [summary, setSummary] = useState<Summary | null>(null)
  const [routes, setRoutes] = useState<RouteListItem[]>([])
  const [search, setSearch] = useState("")
  const [debouncedSearch, setDebouncedSearch] = useState("")
  const [routeFilter, setRouteFilter] = useState("")
  const [vehicleFilter, setVehicleFilter] = useState("")
  const [assignmentStatus, setAssignmentStatus] = useState("all")
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(false)
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const [sheetOpen, setSheetOpen] = useState(false)
  const [assignRouteId, setAssignRouteId] = useState("")
  const [assignVehicleId, setAssignVehicleId] = useState("")
  const [pickupStopId, setPickupStopId] = useState("")
  const [dropStopId, setDropStopId] = useState("")
  const [remarks, setRemarks] = useState("")
  const [routeOptions, setRouteOptions] = useState<RouteOptions | null>(null)
  const [pending, setPending] = useState(false)
  const [replaceConfirmOpen, setReplaceConfirmOpen] = useState(false)
  const [replaceMode, setReplaceMode] = useState<"skip_assigned" | "replace_existing">("skip_assigned")
  const [conflictCount, setConflictCount] = useState(0)
  const [removeConfirmOpen, setRemoveConfirmOpen] = useState(false)

  const listReady = Boolean(scope.academicYearId && scope.gradeId)

  const effectiveSectionId = sectionFilter === ALL_SECTIONS ? undefined : sectionFilter

  useEffect(() => {
    const handle = window.setTimeout(() => setDebouncedSearch(search.trim()), 350)
    return () => window.clearTimeout(handle)
  }, [search])

  useEffect(() => {
    setPage(1)
    setSelectedIds([])
  }, [
    scope.academicYearId,
    scope.gradeId,
    sectionFilter,
    debouncedSearch,
    routeFilter,
    vehicleFilter,
    assignmentStatus,
  ])

  const loadRoutes = useCallback(async () => {
    try {
      const res = await api<{ routes: RouteListItem[] }>("/transport/routes?status=active&pageSize=100")
      setRoutes(res.routes)
    } catch (error) {
      notifyApiFailure(error, "Routes could not be loaded.")
    }
  }, [])

  const queryParams = useCallback(() => {
    const params = new URLSearchParams()
    params.set("academicYearId", scope.academicYearId)
    params.set("gradeId", scope.gradeId)
    if (effectiveSectionId) params.set("sectionId", effectiveSectionId)
    if (debouncedSearch) params.set("q", debouncedSearch)
    if (routeFilter) params.set("routeId", routeFilter)
    if (vehicleFilter) params.set("vehicleId", vehicleFilter)
    params.set("assignmentStatus", assignmentStatus)
    params.set("page", String(page))
    params.set("pageSize", "25")
    return params
  }, [
    scope.academicYearId,
    scope.gradeId,
    effectiveSectionId,
    debouncedSearch,
    routeFilter,
    vehicleFilter,
    assignmentStatus,
    page,
  ])

  const loadStudents = useCallback(async () => {
    if (!listReady) {
      setStudents([])
      return
    }
    setLoading(true)
    try {
      const res = await api<{ students: StudentRow[]; pagination: PaginationMeta }>(
        `/transport/student-assignments?${queryParams().toString()}`,
      )
      setStudents(res.students)
      setPagination(res.pagination)
    } catch (error) {
      notifyApiFailure(error, "Students could not be loaded.")
    } finally {
      setLoading(false)
    }
  }, [listReady, queryParams])

  const loadSummary = useCallback(async () => {
    if (!listReady) {
      setSummary(null)
      return
    }
    try {
      const params = new URLSearchParams({
        academicYearId: scope.academicYearId,
        gradeId: scope.gradeId,
      })
      if (effectiveSectionId) params.set("sectionId", effectiveSectionId)
      const res = await api<Summary>(`/transport/student-assignments/summary?${params.toString()}`)
      setSummary(res)
    } catch (error) {
      notifyApiFailure(error, "Summary could not be loaded.")
    }
  }, [listReady, scope.academicYearId, scope.gradeId, effectiveSectionId])

  useEffect(() => {
    void loadRoutes()
  }, [loadRoutes])

  useEffect(() => {
    void loadStudents()
    void loadSummary()
  }, [loadStudents, loadSummary])

  useEffect(() => {
    if (!assignRouteId) {
      setRouteOptions(null)
      return
    }
    void api<RouteOptions>(`/transport/student-assignments/route-options?routeId=${encodeURIComponent(assignRouteId)}`)
      .then((res) => {
        setRouteOptions(res)
        if (res.vehicles.length === 1) {
          setAssignVehicleId(res.vehicles[0]!.id)
        }
      })
      .catch((error) => notifyApiFailure(error, "Route options could not be loaded."))
  }, [assignRouteId])

  const visibleEnrollmentIds = useMemo(() => students.map((row) => row.enrollmentId), [students])
  const allSelected =
    visibleEnrollmentIds.length > 0 && visibleEnrollmentIds.every((id) => selectedIds.includes(id))

  function toggleRow(enrollmentId: string) {
    setSelectedIds((current) =>
      current.includes(enrollmentId) ? current.filter((id) => id !== enrollmentId) : [...current, enrollmentId],
    )
  }

  function toggleAll() {
    setSelectedIds(allSelected ? [] : visibleEnrollmentIds)
  }

  function openAssignSheet(enrollmentIds: string[], existing?: StudentRow["assignment"]) {
    setSelectedIds(enrollmentIds)
    setAssignRouteId(existing?.routeId ?? "")
    setAssignVehicleId("")
    setPickupStopId("")
    setDropStopId("")
    setRemarks(existing?.remarks ?? "")
    setReplaceMode("skip_assigned")
    setSheetOpen(true)
  }

  async function runAssign(confirmReplace: boolean) {
    if (!listReady || !assignRouteId || selectedIds.length === 0) {
      return
    }
    setPending(true)
    try {
      const body = {
        academicYearId: scope.academicYearId,
        gradeId: scope.gradeId,
        sectionId: effectiveSectionId,
        studentEnrollmentIds: selectedIds,
        routeId: assignRouteId,
        vehicleId: assignVehicleId || null,
        pickupStopId: pickupStopId || null,
        dropStopId: dropStopId || null,
        remarks: remarks.trim() || undefined,
        replaceMode,
        confirmReplace,
      }
      const singleEnrollment = selectedIds.length === 1 ? selectedIds[0]! : null
      const existingRow = singleEnrollment ? students.find((row) => row.enrollmentId === singleEnrollment) : null
      if (singleEnrollment && existingRow?.assignment) {
        await api(`/transport/student-assignments/${existingRow.assignment.id}`, {
          method: "PATCH",
          body: JSON.stringify({
            routeId: assignRouteId,
            vehicleId: assignVehicleId || null,
            pickupStopId: pickupStopId || null,
            dropStopId: dropStopId || null,
            remarks: remarks.trim() || null,
          }),
        })
        notifySuccess("Transport assignment updated.")
        setSheetOpen(false)
        setSelectedIds([])
        await loadStudents()
        await loadSummary()
        return
      }

      const res = await api<{ assignedCount: number; skippedCount: number; replacedCount: number }>(
        "/transport/student-assignments",
        { method: "POST", body: JSON.stringify(body) },
      )
      notifySuccess(
        `${res.assignedCount} student(s) assigned${res.skippedCount ? `, ${res.skippedCount} skipped` : ""}${res.replacedCount ? `, ${res.replacedCount} replaced` : ""}.`,
      )
      setSheetOpen(false)
      setReplaceConfirmOpen(false)
      setSelectedIds([])
      await loadStudents()
      await loadSummary()
    } catch (error) {
      const apiError = error as { code?: string }
      if (apiError?.code === "REPLACE_REQUIRED") {
        const check = await api<{ conflictCount: number }>("/transport/student-assignments/check-conflicts", {
          method: "POST",
          body: JSON.stringify({
            academicYearId: scope.academicYearId,
            studentEnrollmentIds: selectedIds,
          }),
        })
        setConflictCount(check.conflictCount)
        setReplaceConfirmOpen(true)
      } else {
        notifyApiFailure(error, "Assignment could not be saved.")
      }
    } finally {
      setPending(false)
    }
  }

  async function removeAssignments(ids: string[]) {
    if (ids.length === 0) {
      return
    }
    setPending(true)
    try {
      if (ids.length === 1) {
        await api(`/transport/student-assignments/${ids[0]}/remove`, { method: "POST", body: "{}" })
      } else {
        await api("/transport/student-assignments/bulk-remove", {
          method: "POST",
          body: JSON.stringify({ assignmentIds: ids }),
        })
      }
      notifySuccess("Transport assignment removed.")
      setSelectedIds([])
      setRemoveConfirmOpen(false)
      await loadStudents()
      await loadSummary()
    } catch (error) {
      notifyApiFailure(error, "Removal could not be completed.")
    } finally {
      setPending(false)
    }
  }

  const selectedAssignmentIds = useMemo(
    () =>
      students
        .filter((row) => selectedIds.includes(row.enrollmentId) && row.assignment)
        .map((row) => row.assignment!.id),
    [selectedIds, students],
  )

  return (
    <div className="flex flex-col gap-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { label: "Total students", value: summary?.totalStudents },
          { label: "Assigned", value: summary?.assignedStudents },
          { label: "Unassigned", value: summary?.unassignedStudents },
          { label: "Available routes", value: summary?.availableRoutes },
        ].map((card) => (
          <Card key={card.label}>
            <CardHeader className="pb-2">
              <CardTitle className="text-muted-foreground text-sm font-medium">{card.label}</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-semibold tabular-nums">{card.value ?? "—"}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="transport-year">Academic year</Label>
          <select
            id="transport-year"
            className="border-input bg-background h-9 w-full rounded-md border px-3 text-sm"
            value={scope.academicYearId}
            onChange={(event) => scope.setAcademicYearId(event.target.value)}
          >
            <option value="">Choose academic year</option>
            {scope.years.map((year) => (
              <option key={year.id} value={year.id}>
                {academicYearSelectLabel(year)}
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-2">
          <Label htmlFor="transport-grade">Class</Label>
          <select
            id="transport-grade"
            className="border-input bg-background h-9 w-full rounded-md border px-3 text-sm"
            value={scope.gradeId}
            onChange={(event) => scope.setGradeId(event.target.value)}
            disabled={!scope.academicYearId}
          >
            <option value="">Choose class</option>
            {scope.grades.map((grade) => (
              <option key={grade.id} value={grade.id}>
                {grade.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-5">
        <div className="space-y-2 lg:col-span-2">
          <Label htmlFor="bus-search">Search</Label>
          <Input
            id="bus-search"
            placeholder="Name, admission or roll number"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            disabled={!listReady}
          />
        </div>
        <div className="space-y-2">
          <Label>Section filter</Label>
          <select
            className="border-input bg-background h-9 w-full rounded-md border px-3 text-sm"
            value={sectionFilter}
            onChange={(event) => setSectionFilter(event.target.value)}
            disabled={!listReady}
          >
            <option value={ALL_SECTIONS}>All sections</option>
            {scope.filteredSections.map((section) => (
              <option key={section.id} value={section.id}>
                {section.name}
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-2">
          <Label>Route</Label>
          <select
            className="border-input bg-background h-9 w-full rounded-md border px-3 text-sm"
            value={routeFilter}
            onChange={(event) => setRouteFilter(event.target.value)}
          >
            <option value="">All routes</option>
            {routes.map((route) => (
              <option key={route.id} value={route.id}>
                {route.routeName}
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-2">
          <Label>Assignment</Label>
          <select
            className="border-input bg-background h-9 w-full rounded-md border px-3 text-sm"
            value={assignmentStatus}
            onChange={(event) => setAssignmentStatus(event.target.value)}
          >
            <option value="all">All</option>
            <option value="assigned">Assigned</option>
            <option value="not_assigned">Not assigned</option>
          </select>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Button disabled={selectedIds.length === 0} onClick={() => openAssignSheet(selectedIds)}>
          Assign bus / route
        </Button>
        <Button
          variant="outline"
          disabled={selectedAssignmentIds.length === 0}
          onClick={() => setRemoveConfirmOpen(true)}
        >
          Remove assignment
        </Button>
        {selectedIds.length > 0 ? (
          <Button variant="ghost" size="sm" onClick={() => setSelectedIds([])}>
            Clear selection ({selectedIds.length})
          </Button>
        ) : null}
      </div>

      {!listReady ? (
        <ListEmptyState
          title="Choose academic year and class"
          description="Select an academic year and class to load students for transport assignment."
        />
      ) : loading ? (
        <p className="text-muted-foreground text-sm">Loading students…</p>
      ) : students.length === 0 ? (
        <ListEmptyState title="No students found" description="Adjust filters or search terms." />
      ) : (
        <>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-10">
                  <Checkbox checked={allSelected} onCheckedChange={toggleAll} aria-label="Select all visible students" />
                </TableHead>
                <TableHead>Student</TableHead>
                <TableHead>Admission</TableHead>
                <TableHead>Roll</TableHead>
                <TableHead>Section</TableHead>
                <TableHead>Guardian</TableHead>
                <TableHead>Route</TableHead>
                <TableHead>Vehicle</TableHead>
                <TableHead>Pickup</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {students.map((row) => (
                <TableRow key={row.enrollmentId}>
                  <TableCell>
                    <Checkbox
                      checked={selectedIds.includes(row.enrollmentId)}
                      onCheckedChange={() => toggleRow(row.enrollmentId)}
                      aria-label={`Select ${row.displayName}`}
                    />
                  </TableCell>
                  <TableCell className="font-medium">{row.displayName}</TableCell>
                  <TableCell>{row.admissionNumber}</TableCell>
                  <TableCell>{row.rollNumber}</TableCell>
                  <TableCell>{row.sectionName}</TableCell>
                  <TableCell className="max-w-[140px] truncate">{row.primaryGuardianName ?? "—"}</TableCell>
                  <TableCell>{row.assignment?.routeName ?? "—"}</TableCell>
                  <TableCell>{row.assignment?.vehicleRegistration ?? "—"}</TableCell>
                  <TableCell>{row.assignment?.pickupStopName ?? "—"}</TableCell>
                  <TableCell>
                    <StatusBadge value={row.assignment ? "active" : "unassigned"} />
                  </TableCell>
                  <TableCell className="text-right">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => openAssignSheet([row.enrollmentId], row.assignment ?? undefined)}
                    >
                      {row.assignment ? "Edit" : "Assign"}
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          {pagination.totalPages > 1 ? (
            <Pagination>
              <PaginationContent>
                <PaginationItem>
                  <PaginationPrevious
                    disabled={pagination.page <= 1}
                    onClick={() => setPage((current) => Math.max(1, current - 1))}
                  />
                </PaginationItem>
                <PaginationItem>
                  <span className="text-muted-foreground px-3 text-sm">
                    Page {pagination.page} of {pagination.totalPages}
                  </span>
                </PaginationItem>
                <PaginationItem>
                  <PaginationNext
                    disabled={pagination.page >= pagination.totalPages}
                    onClick={() => setPage((current) => Math.min(pagination.totalPages, current + 1))}
                  />
                </PaginationItem>
              </PaginationContent>
            </Pagination>
          ) : null}
        </>
      )}

      <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
        <SheetContent className="flex w-full flex-col gap-0 overflow-y-auto sm:max-w-md">
          <SheetHeader className="border-b px-6 py-4 pr-12">
            <SheetTitle>Assign bus / route</SheetTitle>
            <SheetDescription>
              {selectedIds.length} student(s) selected for {scope.grades.find((g) => g.id === scope.gradeId)?.name ?? "class"}.
            </SheetDescription>
          </SheetHeader>
          <div className="flex flex-col gap-4 px-6 py-6">
            <div className="space-y-2">
              <Label>Route</Label>
              <select
                className="border-input bg-background h-9 w-full rounded-md border px-3 text-sm"
                value={assignRouteId}
                onChange={(event) => setAssignRouteId(event.target.value)}
              >
                <option value="">Choose route</option>
                {routes.map((route) => (
                  <option key={route.id} value={route.id}>
                    {route.routeName} ({route.routeCode})
                  </option>
                ))}
              </select>
            </div>
            {routeOptions && routeOptions.vehicles.length > 0 ? (
              <div className="space-y-2">
                <Label>Vehicle</Label>
                <select
                  className="border-input bg-background h-9 w-full rounded-md border px-3 text-sm"
                  value={assignVehicleId}
                  onChange={(event) => setAssignVehicleId(event.target.value)}
                >
                  <option value="">Route vehicle</option>
                  {routeOptions.vehicles.map((vehicle) => (
                    <option key={vehicle.id} value={vehicle.id}>
                      {vehicle.registrationNumber}
                    </option>
                  ))}
                </select>
              </div>
            ) : null}
            {routeOptions && routeOptions.pickupStops.length > 0 ? (
              <div className="space-y-2">
                <Label>Pickup stop</Label>
                <select
                  className="border-input bg-background h-9 w-full rounded-md border px-3 text-sm"
                  value={pickupStopId}
                  onChange={(event) => setPickupStopId(event.target.value)}
                >
                  <option value="">Optional</option>
                  {routeOptions.pickupStops.map((stop) => (
                    <option key={stop.id} value={stop.id}>
                      {stop.stopName} ({stop.arrivalTimeDisplay})
                    </option>
                  ))}
                </select>
              </div>
            ) : null}
            {routeOptions && routeOptions.dropStops.length > 0 ? (
              <div className="space-y-2">
                <Label>Drop stop</Label>
                <select
                  className="border-input bg-background h-9 w-full rounded-md border px-3 text-sm"
                  value={dropStopId}
                  onChange={(event) => setDropStopId(event.target.value)}
                >
                  <option value="">Optional</option>
                  {routeOptions.dropStops.map((stop) => (
                    <option key={stop.id} value={stop.id}>
                      {stop.stopName} ({stop.arrivalTimeDisplay})
                    </option>
                  ))}
                </select>
              </div>
            ) : null}
            <div className="space-y-2">
              <Label>Remarks</Label>
              <Input value={remarks} onChange={(event) => setRemarks(event.target.value)} placeholder="Optional" />
            </div>
            <div className="space-y-2">
              <Label>Existing assignments</Label>
              <select
                className="border-input bg-background h-9 w-full rounded-md border px-3 text-sm"
                value={replaceMode}
                onChange={(event) => setReplaceMode(event.target.value as typeof replaceMode)}
              >
                <option value="skip_assigned">Assign unassigned only</option>
                <option value="replace_existing">Replace existing assignments</option>
              </select>
            </div>
          </div>
          <SheetFooter className="border-t px-6 sm:flex-row sm:justify-end">
            <Button variant="outline" onClick={() => setSheetOpen(false)}>
              Cancel
            </Button>
            <Button disabled={pending || !assignRouteId} onClick={() => void runAssign(false)}>
              {pending ? "Saving…" : "Confirm assignment"}
            </Button>
          </SheetFooter>
        </SheetContent>
      </Sheet>

      <ConfirmDialog
        open={replaceConfirmOpen}
        onOpenChange={setReplaceConfirmOpen}
        title="Replace existing assignments?"
        description={`${conflictCount} selected student(s) already have transport. Replacing will end the current assignment and create a new one.`}
        confirmLabel="Replace assignments"
        pending={pending}
        onConfirm={() => void runAssign(true)}
      />

      <ConfirmDialog
        open={removeConfirmOpen}
        onOpenChange={setRemoveConfirmOpen}
        title="Remove transport assignment?"
        description={`This will remove active transport for ${selectedAssignmentIds.length} student(s). Historical records are kept for audit.`}
        confirmLabel="Remove"
        destructive
        pending={pending}
        onConfirm={() => void removeAssignments(selectedAssignmentIds)}
      />
    </div>
  )
}