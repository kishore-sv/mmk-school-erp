"use client"

import { useCallback, useEffect, useMemo, useState } from "react"

import { ListEmptyState } from "@/components/list-empty-state"
import { Checkbox } from "@/components/ui/checkbox"
import { StatusBadge } from "@/components/status-badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Sheet,
  SheetContent,
  SheetDescription,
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
import { AcademicScopeFilters } from "@/features/examination/academic-scope-filters"
import { useAcademicScope } from "@/features/examination/use-academic-scope"
import type { StudentListItem } from "@/features/student-management/student-types"
import { api } from "@/lib/api"
import { formatInr } from "@/lib/money"
import { notifyApiFailure, notifySuccess } from "@/lib/notify"

import type { FeeStructureSummary } from "./fee-types"

type AssignmentRow = {
  id: string
  studentId: string
  studentName: string
  studentNumber: string
  rollNumber: string | null
  structureName: string
  payableTotalPaise: number
  paidTotalPaise: number
}

type AssignmentDetail = {
  assignment: {
    id: string
    studentId: string
    structureName: string
    assignedTotalPaise: number
    concessionTotalPaise: number
    payableTotalPaise: number
    paidTotalPaise: number
    balancePaise: number
    status: string
  }
  concessions: Array<{
    id: string
    concessionType: string
    amountPaise: number
    percentage: number | null
    reason: string
  }>
}

export function FeeAssignmentsTab() {
  const scope = useAcademicScope()
  const [structures, setStructures] = useState<FeeStructureSummary[]>([])
  const [students, setStudents] = useState<StudentListItem[]>([])
  const [assignments, setAssignments] = useState<AssignmentRow[]>([])
  const [structureId, setStructureId] = useState("")
  const [selectedEnrollmentIds, setSelectedEnrollmentIds] = useState<string[]>([])
  const [previewTotal, setPreviewTotal] = useState<number | null>(null)
  const [previewCount, setPreviewCount] = useState(0)
  const [pending, setPending] = useState(false)
  const [detailOpen, setDetailOpen] = useState(false)
  const [detail, setDetail] = useState<AssignmentDetail | null>(null)
  const [concessionForm, setConcessionForm] = useState({
    concessionType: "fixed" as "fixed" | "percentage" | "waiver",
    amountRupees: "",
    percentage: "",
    reason: "",
  })

  const scopeReady = Boolean(scope.academicYearId && scope.gradeId && scope.sectionId)

  const enrollableStudents = useMemo(
    () => students.filter((student) => student.placement?.enrollmentId),
    [students],
  )

  const allEnrollmentIds = useMemo(
    () => enrollableStudents.map((student) => student.placement!.enrollmentId),
    [enrollableStudents],
  )

  const allStudentsSelected =
    allEnrollmentIds.length > 0 && allEnrollmentIds.every((id) => selectedEnrollmentIds.includes(id))

  const loadStructures = useCallback(async () => {
    if (!scopeReady) {
      setStructures([])
      return
    }
    try {
      const res = await api<{ structures: FeeStructureSummary[] }>(
        `/fees/structures?academicYearId=${scope.academicYearId}&gradeId=${scope.gradeId}&sectionId=${scope.sectionId}`,
      )
      setStructures(res.structures)
      setStructureId((current) => current || res.structures[0]?.id || "")
    } catch (error) {
      notifyApiFailure(error, "Structures could not be loaded.")
    }
  }, [scope.academicYearId, scope.gradeId, scope.sectionId, scopeReady])

  const loadStudents = useCallback(async () => {
    if (!scopeReady) {
      setStudents([])
      return
    }
    try {
      const params = new URLSearchParams({
        academicYearId: scope.academicYearId,
        gradeId: scope.gradeId,
        sectionId: scope.sectionId,
        status: "active",
        pageSize: "100",
      })
      const res = await api<{ students: StudentListItem[] }>(`/students?${params.toString()}`)
      setStudents(res.students)
    } catch (error) {
      notifyApiFailure(error, "Students could not be loaded.")
    }
  }, [scope.academicYearId, scope.gradeId, scope.sectionId, scopeReady])

  const loadAssignments = useCallback(async () => {
    if (!scopeReady) {
      setAssignments([])
      return
    }
    try {
      const params = new URLSearchParams({
        academicYearId: scope.academicYearId,
        gradeId: scope.gradeId,
        sectionId: scope.sectionId,
        pageSize: "50",
      })
      const res = await api<{ assignments: AssignmentRow[] }>(`/fees/assignments?${params.toString()}`)
      setAssignments(res.assignments)
    } catch (error) {
      notifyApiFailure(error, "Assignments could not be loaded.")
    }
  }, [scope.academicYearId, scope.gradeId, scope.sectionId, scopeReady])

  useEffect(() => {
    void loadStructures()
    void loadStudents()
    void loadAssignments()
    setSelectedEnrollmentIds([])
    setPreviewTotal(null)
  }, [loadStructures, loadStudents, loadAssignments])

  function toggleEnrollment(enrollmentId: string) {
    setSelectedEnrollmentIds((current) =>
      current.includes(enrollmentId) ? current.filter((id) => id !== enrollmentId) : [...current, enrollmentId],
    )
  }

  function toggleAllStudents() {
    setSelectedEnrollmentIds(allStudentsSelected ? [] : allEnrollmentIds)
  }

  async function runPreview() {
    if (!scopeReady || !structureId || selectedEnrollmentIds.length === 0) {
      return
    }
    setPending(true)
    try {
      const res = await api<{ assignedTotalPaise: number; enrollmentCount: number }>("/fees/assignments/preview", {
        method: "POST",
        body: JSON.stringify({
          academicYearId: scope.academicYearId,
          gradeId: scope.gradeId,
          sectionId: scope.sectionId,
          structureId,
          studentEnrollmentIds: selectedEnrollmentIds,
        }),
      })
      setPreviewTotal(res.assignedTotalPaise)
      setPreviewCount(res.enrollmentCount)
    } catch (error) {
      notifyApiFailure(error, "Preview could not be generated.")
    } finally {
      setPending(false)
    }
  }

  async function assignSelected() {
    if (!scopeReady || !structureId || selectedEnrollmentIds.length === 0) {
      return
    }
    setPending(true)
    try {
      await api("/fees/assignments", {
        method: "POST",
        body: JSON.stringify({
          academicYearId: scope.academicYearId,
          gradeId: scope.gradeId,
          sectionId: scope.sectionId,
          structureId,
          studentEnrollmentIds: selectedEnrollmentIds,
        }),
      })
      notifySuccess("Fees assigned to selected students.")
      setSelectedEnrollmentIds([])
      setPreviewTotal(null)
      await loadAssignments()
    } catch (error) {
      notifyApiFailure(error, "Fees could not be assigned.")
    } finally {
      setPending(false)
    }
  }

  async function openDetail(assignmentId: string) {
    try {
      const res = await api<AssignmentDetail>(`/fees/assignments/${assignmentId}`)
      setDetail(res)
      setConcessionForm({ concessionType: "fixed", amountRupees: "", percentage: "", reason: "" })
      setDetailOpen(true)
    } catch (error) {
      notifyApiFailure(error, "Assignment detail could not be loaded.")
    }
  }

  async function applyConcession() {
    if (!detail || !concessionForm.reason.trim()) {
      return
    }
    setPending(true)
    try {
      const body: Record<string, unknown> = {
        concessionType: concessionForm.concessionType,
        reason: concessionForm.reason.trim(),
      }
      if (concessionForm.concessionType === "fixed") {
        body.amountRupees = concessionForm.amountRupees.trim()
      }
      if (concessionForm.concessionType === "percentage") {
        body.percentage = Number(concessionForm.percentage)
      }
      const res = await api<AssignmentDetail>(`/fees/assignments/${detail.assignment.id}/concessions`, {
        method: "POST",
        body: JSON.stringify(body),
      })
      setDetail(res)
      notifySuccess("Concession recorded.")
      await loadAssignments()
    } catch (error) {
      notifyApiFailure(error, "Concession could not be saved.")
    } finally {
      setPending(false)
    }
  }

  return (
    <div className="space-y-4">
      <AcademicScopeFilters
        years={scope.years}
        grades={scope.grades}
        sections={scope.sections}
        academicYearId={scope.academicYearId}
        gradeId={scope.gradeId}
        sectionId={scope.sectionId}
        onAcademicYearChange={scope.setAcademicYearId}
        onGradeChange={scope.setGradeId}
        onSectionChange={scope.setSectionId}
      />

      {scopeReady ? (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Assign fees to students</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="assign-structure">Fee structure</Label>
              <select
                id="assign-structure"
                className="border-input bg-background h-9 w-full max-w-md rounded-md border px-3 text-sm"
                value={structureId}
                onChange={(e) => setStructureId(e.target.value)}
              >
                <option value="">Choose structure</option>
                {structures.map((structure) => (
                  <option key={structure.id} value={structure.id}>
                    {structure.name} (v{structure.version})
                  </option>
                ))}
              </select>
            </div>

            {enrollableStudents.length === 0 ? (
              <ListEmptyState title="No active students" description="Enroll students in this section first." />
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-28">
                      <div className="flex items-center gap-2">
                        <Checkbox checked={allStudentsSelected} onCheckedChange={() => toggleAllStudents()} />
                        <span>Select</span>
                      </div>
                    </TableHead>
                    <TableHead>Student</TableHead>
                    <TableHead>Roll</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {enrollableStudents.map((student) => {
                    const enrollmentId = student.placement!.enrollmentId
                    return (
                      <TableRow key={student.id}>
                        <TableCell>
                          <Checkbox
                            checked={selectedEnrollmentIds.includes(enrollmentId)}
                            onCheckedChange={() => toggleEnrollment(enrollmentId)}
                          />
                        </TableCell>
                        <TableCell className="font-medium">{student.displayName}</TableCell>
                        <TableCell>{student.placement?.rollNumber ?? "-"}</TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            )}

            <div className="flex flex-wrap items-center gap-2">
              <Button type="button" variant="outline" disabled={pending} onClick={() => void runPreview()}>
                Preview
              </Button>
              <Button
                type="button"
                disabled={pending || selectedEnrollmentIds.length === 0}
                onClick={() => void assignSelected()}
              >
                Assign to selected
              </Button>
              {previewTotal !== null ? (
                <p className="text-muted-foreground text-sm">
                  Preview: {previewCount} student(s) · {formatInr(previewTotal)} mandatory total each
                </p>
              ) : null}
            </div>
          </CardContent>
        </Card>
      ) : null}

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Active assignments in this section</CardTitle>
        </CardHeader>
        <CardContent>
          {!scopeReady ? (
            <p className="text-muted-foreground text-sm">Choose academic year, class, and section.</p>
          ) : assignments.length === 0 ? (
            <ListEmptyState title="No assignments yet" description="Assign a structure to students above." />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Student</TableHead>
                  <TableHead>Structure</TableHead>
                  <TableHead className="text-right">Payable</TableHead>
                  <TableHead className="text-right">Paid</TableHead>
                  <TableHead />
                </TableRow>
              </TableHeader>
              <TableBody>
                {assignments.map((row) => (
                  <TableRow key={row.id}>
                    <TableCell>
                      <div className="font-medium">{row.studentName}</div>
                      <div className="text-muted-foreground text-xs">{row.studentNumber}</div>
                    </TableCell>
                    <TableCell>{row.structureName}</TableCell>
                    <TableCell className="text-right">{formatInr(row.payableTotalPaise)}</TableCell>
                    <TableCell className="text-right">{formatInr(row.paidTotalPaise)}</TableCell>
                    <TableCell>
                      <Button type="button" variant="ghost" size="sm" onClick={() => void openDetail(row.id)}>
                        Details
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Sheet open={detailOpen} onOpenChange={setDetailOpen}>
        <SheetContent className="flex w-full flex-col gap-0 overflow-y-auto sm:max-w-md">
          <SheetHeader className="border-b px-6 py-4 pr-12">
            <SheetTitle>Assignment detail</SheetTitle>
            <SheetDescription>Review balances and apply concessions.</SheetDescription>
          </SheetHeader>
          {detail ? (
            <div className="space-y-4 px-6 py-6">
              <div className="text-sm">
                <p>
                  <span className="text-muted-foreground">Structure:</span> {detail.assignment.structureName}
                </p>
                <p>
                  <span className="text-muted-foreground">Payable:</span> {formatInr(detail.assignment.payableTotalPaise)}
                </p>
                <p>
                  <span className="text-muted-foreground">Paid:</span> {formatInr(detail.assignment.paidTotalPaise)}
                </p>
                <p>
                  <span className="text-muted-foreground">Balance:</span> {formatInr(detail.assignment.balancePaise)}
                </p>
                <StatusBadge value={detail.assignment.status} className="mt-2" />
              </div>

              {detail.concessions.length > 0 ? (
                <ul className="text-muted-foreground space-y-1 text-sm">
                  {detail.concessions.map((c) => (
                    <li key={c.id}>
                      {c.concessionType}: {formatInr(c.amountPaise)} - {c.reason}
                    </li>
                  ))}
                </ul>
              ) : null}

              <div className="space-y-3 border-t pt-4">
                <p className="text-sm font-medium">Add concession</p>
                <div className="space-y-2">
                  <Label htmlFor="conc-type">Type</Label>
                  <select
                    id="conc-type"
                    className="border-input bg-background h-9 w-full rounded-md border px-3 text-sm"
                    value={concessionForm.concessionType}
                    onChange={(e) =>
                      setConcessionForm((f) => ({
                        ...f,
                        concessionType: e.target.value as typeof concessionForm.concessionType,
                      }))
                    }
                  >
                    <option value="fixed">Fixed amount</option>
                    <option value="percentage">Percentage</option>
                    <option value="waiver">Full waiver</option>
                  </select>
                </div>
                {concessionForm.concessionType === "fixed" ? (
                  <div className="space-y-2">
                    <Label htmlFor="conc-amt">Amount (₹)</Label>
                    <Input
                      id="conc-amt"
                      value={concessionForm.amountRupees}
                      onChange={(e) => setConcessionForm((f) => ({ ...f, amountRupees: e.target.value }))}
                    />
                  </div>
                ) : null}
                {concessionForm.concessionType === "percentage" ? (
                  <div className="space-y-2">
                    <Label htmlFor="conc-pct">Percentage</Label>
                    <Input
                      id="conc-pct"
                      type="number"
                      min={1}
                      max={100}
                      value={concessionForm.percentage}
                      onChange={(e) => setConcessionForm((f) => ({ ...f, percentage: e.target.value }))}
                    />
                  </div>
                ) : null}
                <div className="space-y-2">
                  <Label htmlFor="conc-reason">Reason</Label>
                  <Input
                    id="conc-reason"
                    value={concessionForm.reason}
                    onChange={(e) => setConcessionForm((f) => ({ ...f, reason: e.target.value }))}
                  />
                </div>
                <Button type="button" className="w-full" disabled={pending} onClick={() => void applyConcession()}>
                  {pending ? "Saving..." : "Apply concession"}
                </Button>
              </div>
            </div>
          ) : null}
        </SheetContent>
      </Sheet>
    </div>
  )
}