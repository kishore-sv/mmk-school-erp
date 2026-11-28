"use client"

import { useCallback, useEffect, useState } from "react"

import { ListEmptyState } from "@/components/list-empty-state"
import { StatusBadge } from "@/components/status-badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { api } from "@/lib/api"
import { notifyApiFailure, notifySuccess } from "@/lib/notify"

import { AcademicScopeFilters } from "./academic-scope-filters"
import { useAcademicScope } from "./use-academic-scope"

type ExaminationOption = { id: string; structureName: string }
type ProgressItem = {
  submissionId: string
  subjectName: string
  teacherName: string
  eligibleStudents: number
  enteredStudents: number
  status: string
}

type SubmissionDetail = {
  submissionId: string
  subjectName: string
  maxMarks: number
  status: string
  students: Array<{
    enrollmentId: string
    studentName: string
    rollNumber: string
    status: string
    marksObtained: number | null
  }>
}

export function MarksReviewTab() {
  const scope = useAcademicScope()
  const [examinations, setExaminations] = useState<ExaminationOption[]>([])
  const [examinationId, setExaminationId] = useState("")
  const [progress, setProgress] = useState<ProgressItem[]>([])
  const [detail, setDetail] = useState<SubmissionDetail | null>(null)
  const [loading, setLoading] = useState(false)

  const loadExaminations = useCallback(async () => {
    const params = new URLSearchParams({ page: "1", pageSize: "100" })
    if (scope.academicYearId) {
      params.set("academicYearId", scope.academicYearId)
    }
    if (scope.gradeId) {
      params.set("gradeId", scope.gradeId)
    }
    if (scope.sectionId) {
      params.set("sectionId", scope.sectionId)
    }
    try {
      const res = await api<{ items: Array<{ id: string; structureName: string }> }>(
        `/examination/instances?${params.toString()}`,
      )
      setExaminations(res.items)
      setExaminationId((current) => current || res.items[0]?.id || "")
    } catch (error) {
      notifyApiFailure(error, "Examinations could not be loaded.")
    }
  }, [scope.academicYearId, scope.gradeId, scope.sectionId])

  const loadProgress = useCallback(async () => {
    if (!examinationId) {
      setProgress([])
      return
    }
    setLoading(true)
    try {
      const res = await api<{ items: ProgressItem[] }>(`/examination/instances/${examinationId}/marks-progress`)
      setProgress(res.items)
    } catch (error) {
      notifyApiFailure(error, "Submission progress could not be loaded.")
    } finally {
      setLoading(false)
    }
  }, [examinationId])

  useEffect(() => {
    void loadExaminations()
  }, [loadExaminations])

  useEffect(() => {
    void loadProgress()
    setDetail(null)
  }, [loadProgress])

  async function openSubmission(submissionId: string) {
    try {
      const res = await api<SubmissionDetail>(`/examination/marks-submissions/${submissionId}`)
      setDetail(res)
    } catch (error) {
      notifyApiFailure(error, "Submission could not be opened.")
    }
  }

  async function approveSubmission(submissionId: string) {
    try {
      await api(`/examination/marks-submissions/${submissionId}/approve`, { method: "POST", body: "{}" })
      notifySuccess("Submission approved.")
      await loadProgress()
    } catch (error) {
      notifyApiFailure(error, "Submission could not be approved.")
    }
  }

  async function saveDraftMarks() {
    if (!detail) {
      return
    }
    try {
      await api(`/examination/marks-submissions/${detail.submissionId}/draft`, {
        method: "PUT",
        body: JSON.stringify({
          results: detail.students.map((student) => ({
            studentEnrollmentId: student.enrollmentId,
            status: student.status,
            marksObtained: student.marksObtained,
          })),
        }),
      })
      notifySuccess("Marks draft saved.")
    } catch (error) {
      notifyApiFailure(error, "Marks could not be saved.")
    }
  }

  async function submitMarks() {
    if (!detail) {
      return
    }
    try {
      await saveDraftMarks()
      await api(`/examination/marks-submissions/${detail.submissionId}/submit`, { method: "POST", body: "{}" })
      notifySuccess("Marks submitted.")
      await loadProgress()
      await openSubmission(detail.submissionId)
    } catch (error) {
      notifyApiFailure(error, "Marks could not be submitted.")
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
      <div className="space-y-2">
        <Label htmlFor="marks-exam">Examination</Label>
        <select
          id="marks-exam"
          className="border-input bg-background h-9 w-full rounded-md border px-3 text-sm sm:max-w-md"
          value={examinationId}
          onChange={(event) => setExaminationId(event.target.value)}
        >
          <option value="">Choose examination</option>
          {examinations.map((exam) => (
            <option key={exam.id} value={exam.id}>
              {exam.structureName}
            </option>
          ))}
        </select>
      </div>
      {!examinationId ? (
        <ListEmptyState
          size="md"
          title="Choose an examination"
          description="Select an examination with marks entry open to review and approve subject submissions."
        />
      ) : loading ? (
        <p className="text-muted-foreground text-sm">Loading progress...</p>
      ) : progress.length === 0 ? (
        <ListEmptyState
          size="md"
          title="No marks assignments"
          description="Open marks entry on this examination to create per-subject assignments for teachers."
        />
      ) : (
        <Card>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Subject</TableHead>
                  <TableHead>Teacher</TableHead>
                  <TableHead>Students</TableHead>
                  <TableHead>Entered</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {progress.map((row) => (
                  <TableRow key={row.submissionId}>
                    <TableCell>{row.subjectName}</TableCell>
                    <TableCell>{row.teacherName}</TableCell>
                    <TableCell>{row.eligibleStudents}</TableCell>
                    <TableCell>{row.enteredStudents}</TableCell>
                    <TableCell>
                      <StatusBadge value={row.status} />
                    </TableCell>
                    <TableCell className="space-x-2 text-right">
                      <Button type="button" size="sm" variant="outline" onClick={() => void openSubmission(row.submissionId)}>
                        View
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        onClick={() => void approveSubmission(row.submissionId)}
                        disabled={row.status !== "submitted"}
                      >
                        Approve
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      {detail ? (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-base">
              {detail.subjectName} -max {detail.maxMarks}
            </CardTitle>
            <div className="flex gap-2">
              <Button type="button" variant="outline" onClick={() => void saveDraftMarks()}>
                Save draft
              </Button>
              <Button type="button" onClick={() => void submitMarks()}>
                Submit marks
              </Button>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Student</TableHead>
                  <TableHead>Roll</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Marks</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {detail.students.map((student) => (
                  <TableRow key={student.enrollmentId}>
                    <TableCell>{student.studentName}</TableCell>
                    <TableCell>{student.rollNumber}</TableCell>
                    <TableCell>
                      <select
                        className="border-input bg-background h-8 rounded-md border px-2 text-sm"
                        value={student.status}
                        onChange={(event) =>
                          setDetail((current) =>
                            current
                              ? {
                                  ...current,
                                  students: current.students.map((row) =>
                                    row.enrollmentId === student.enrollmentId
                                      ? { ...row, status: event.target.value }
                                      : row,
                                  ),
                                }
                              : current,
                          )
                        }
                      >
                        <option value="present">Present</option>
                        <option value="absent">Absent</option>
                        <option value="exempt">Exempt</option>
                      </select>
                    </TableCell>
                    <TableCell>
                      <Input
                        className="h-8 w-24"
                        type="number"
                        min={0}
                        max={detail.maxMarks}
                        value={student.marksObtained ?? ""}
                        disabled={student.status !== "present"}
                        onChange={(event) =>
                          setDetail((current) =>
                            current
                              ? {
                                  ...current,
                                  students: current.students.map((row) =>
                                    row.enrollmentId === student.enrollmentId
                                      ? {
                                          ...row,
                                          marksObtained: event.target.value ? Number(event.target.value) : null,
                                        }
                                      : row,
                                  ),
                                }
                              : current,
                          )
                        }
                      />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      ) : null}
    </div>
  )
}