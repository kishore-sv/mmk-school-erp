"use client"

import { useCallback, useEffect, useState } from "react"

import { ListEmptyState } from "@/components/list-empty-state"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import { api } from "@/lib/api"
import { notifyApiFailure } from "@/lib/notify"

import type { StudentListItem } from "@/features/student-management/student-types"

import { AcademicScopeFilters } from "./academic-scope-filters"
import { useAcademicScope } from "./use-academic-scope"

type ExaminationOption = { id: string; structureName: string; status: string }
type StudentOption = { enrollmentId: string; studentName: string; rollNumber: string }

type ReportCard = {
  examinationName: string
  academicYearName: string
  gradeName: string
  sectionName: string
  publishedAt: string
  student: {
    studentName: string
    rollNumber: string
    percentage: number
    grade: string | null
    resultStatus: string
    subjects: Array<{
      subjectName: string
      maxMarks: number
      obtained: number
      grade: string | null
    }>
  }
}

export function StudentReportCardsTab() {
  const scope = useAcademicScope()
  const [examinations, setExaminations] = useState<ExaminationOption[]>([])
  const [students, setStudents] = useState<StudentOption[]>([])
  const [examinationId, setExaminationId] = useState("")
  const [enrollmentId, setEnrollmentId] = useState("")
  const [reportCard, setReportCard] = useState<ReportCard | null>(null)

  const loadExaminations = useCallback(async () => {
    const params = new URLSearchParams({ page: "1", pageSize: "100", status: "published" })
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
      const res = await api<{ items: ExaminationOption[] }>(`/examination/instances?${params.toString()}`)
      setExaminations(res.items)
    } catch (error) {
      notifyApiFailure(error, "Examinations could not be loaded.")
    }
  }, [scope.academicYearId, scope.gradeId, scope.sectionId])

  const loadStudents = useCallback(async () => {
    if (!scope.academicYearId || !scope.sectionId) {
      setStudents([])
      return
    }
    try {
      const pageSize = 100
      let page = 1
      const collected: StudentListItem[] = []
      while (true) {
        const params = new URLSearchParams({
          academicYearId: scope.academicYearId,
          sectionId: scope.sectionId,
          page: String(page),
          pageSize: String(pageSize),
        })
        if (scope.gradeId) {
          params.set("gradeId", scope.gradeId)
        }
        const res = await api<{
          students: StudentListItem[]
          pagination: { total: number }
        }>(`/students?${params.toString()}`)
        collected.push(...res.students)
        if (collected.length >= res.pagination.total || res.students.length === 0) {
          break
        }
        page += 1
      }
      setStudents(
        collected.flatMap((item) =>
          item.placement
            ? [
                {
                  enrollmentId: item.placement.enrollmentId,
                  studentName: item.displayName,
                  rollNumber: item.placement.rollNumber,
                },
              ]
            : [],
        ),
      )
    } catch (error) {
      notifyApiFailure(error, "Students could not be loaded.")
    }
  }, [scope.academicYearId, scope.gradeId, scope.sectionId])

  useEffect(() => {
    void loadExaminations()
    void loadStudents()
  }, [loadExaminations, loadStudents])

  async function loadReportCard() {
    if (!examinationId || !enrollmentId || !scope.academicYearId || !scope.sectionId) {
      return
    }
    try {
      const params = new URLSearchParams({
        academicYearId: scope.academicYearId,
        examinationId,
        sectionId: scope.sectionId,
        studentEnrollmentId: enrollmentId,
        page: "1",
        pageSize: "1",
      })
      const res = await api<ReportCard>(`/examination/report-cards/student?${params.toString()}`)
      setReportCard(res)
    } catch (error) {
      notifyApiFailure(error, "Report card could not be loaded.")
      setReportCard(null)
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
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1">
          <Label>Published examination</Label>
          <select
            className="border-input bg-background h-9 w-full rounded-md border px-3 text-sm"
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
        <div className="space-y-1">
          <Label>Student</Label>
          <select
            className="border-input bg-background h-9 w-full rounded-md border px-3 text-sm"
            value={enrollmentId}
            onChange={(event) => setEnrollmentId(event.target.value)}
          >
            <option value="">Choose student</option>
            {students.map((student) => (
              <option key={student.enrollmentId} value={student.enrollmentId}>
                {student.rollNumber} -{student.studentName}
              </option>
            ))}
          </select>
        </div>
      </div>
      <button
        type="button"
        className="bg-primary text-primary-foreground hover:bg-primary/90 h-9 rounded-md px-4 text-sm"
        onClick={() => void loadReportCard()}
      >
        Preview report card
      </button>
      {reportCard ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              {reportCard.student.studentName} - {reportCard.examinationName}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <p>
              {reportCard.gradeName} {reportCard.sectionName} · {reportCard.academicYearName}
            </p>
            <p>Published {new Date(reportCard.publishedAt).toLocaleString("en-IN")}</p>
            <ul className="mt-2 space-y-1">
              {reportCard.student.subjects.map((subject) => (
                <li key={subject.subjectName}>
                  {subject.subjectName}: {subject.obtained}/{subject.maxMarks}
                  {subject.grade ? ` (${subject.grade})` : ""}
                </li>
              ))}
            </ul>
            <p className="font-medium">
              Total {reportCard.student.percentage.toFixed(2)}% · Grade {reportCard.student.grade ?? "-"} ·{" "}
              {reportCard.student.resultStatus}
            </p>
          </CardContent>
        </Card>
      ) : (
        <ListEmptyState
          size="md"
          title="No report card to preview"
          description="Choose a published examination and student, then click Preview report card."
        />
      )}
    </div>
  )
}