"use client"

import { useCallback, useEffect, useState } from "react"

import { ListEmptyState } from "@/components/list-empty-state"
import { Card, CardContent } from "@/components/ui/card"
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
import { notifyApiFailure } from "@/lib/notify"

import { AcademicScopeFilters } from "./academic-scope-filters"
import { useAcademicScope } from "./use-academic-scope"

type ExaminationOption = { id: string; structureName: string }

export function ClassResultsTab() {
  const scope = useAcademicScope()
  const [examinations, setExaminations] = useState<ExaminationOption[]>([])
  const [examinationId, setExaminationId] = useState("")
  const [rows, setRows] = useState<
    Array<{
      studentName: string
      rollNumber: string
      percentage: number
      grade: string | null
      resultStatus: string
    }>
  >([])
  const [summary, setSummary] = useState<{
    totalStudents: number
    passed: number
    failed: number
    averagePercentage: number
    highestPercentage: number
  } | null>(null)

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
      setExaminations([])
    }
  }, [scope.academicYearId, scope.gradeId, scope.sectionId])

  const loadResults = useCallback(async () => {
    if (!examinationId || !scope.academicYearId || !scope.sectionId) {
      setRows([])
      setSummary(null)
      return
    }
    try {
      type ClassResultsResponse = {
        total: number
        summary: {
          totalStudents: number
          passed: number
          failed: number
          averagePercentage: number
          highestPercentage: number
        }
        items: Array<{
          studentName: string
          rollNumber: string
          percentage: number
          grade: string | null
          resultStatus: string
        }>
      }
      const pageSize = 100
      let page = 1
      const items: ClassResultsResponse["items"] = []
      let summaryResult: ClassResultsResponse["summary"] | null = null
      while (true) {
        const params = new URLSearchParams({
          academicYearId: scope.academicYearId,
          examinationId,
          sectionId: scope.sectionId,
          page: String(page),
          pageSize: String(pageSize),
        })
        const res = await api<ClassResultsResponse>(`/examination/report-cards/class-results?${params.toString()}`)
        summaryResult = res.summary
        items.push(...res.items)
        if (items.length >= res.total || res.items.length === 0) {
          break
        }
        page += 1
      }
      setRows(items)
      setSummary(summaryResult)
    } catch (error) {
      notifyApiFailure(error, "Class results could not be loaded.")
    }
  }, [examinationId, scope.academicYearId, scope.sectionId])

  useEffect(() => {
    void loadExaminations()
  }, [loadExaminations])

  useEffect(() => {
    void loadResults()
  }, [loadResults])

  const scopeReady = Boolean(scope.academicYearId && scope.gradeId && scope.sectionId)

  function renderResultsPanel() {
    if (!scopeReady) {
      return (
        <ListEmptyState
          size="md"
          title="Choose class and section"
          description="Select academic year, class, and section to load published class results."
        />
      )
    }
    if (examinations.length === 0) {
      return (
        <ListEmptyState
          size="md"
          title="No published examinations"
          description="Publish results from Examinations → Published results, then return here."
        />
      )
    }
    if (!examinationId) {
      return (
        <ListEmptyState
          size="md"
          title="Choose an examination"
          description="Pick a published examination from the list above to view the class result sheet."
        />
      )
    }
    if (rows.length === 0) {
      return (
        <ListEmptyState
          size="md"
          title="No student results"
          description="This examination has no published marks for students in this section yet."
        />
      )
    }
    return (
      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Student</TableHead>
                <TableHead>Roll</TableHead>
                <TableHead>Percentage</TableHead>
                <TableHead>Grade</TableHead>
                <TableHead>Result</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => (
                <TableRow key={row.rollNumber + row.studentName}>
                  <TableCell>{row.studentName}</TableCell>
                  <TableCell>{row.rollNumber}</TableCell>
                  <TableCell>{row.percentage.toFixed(2)}</TableCell>
                  <TableCell>{row.grade ?? "—"}</TableCell>
                  <TableCell>{row.resultStatus}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    )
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
      <div className="space-y-1 sm:max-w-md">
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
      {summary ? (
        <p className="text-muted-foreground text-sm">
          {summary.totalStudents} students · {summary.passed} passed · {summary.failed} failed · avg{" "}
          {summary.averagePercentage.toFixed(2)}%
        </p>
      ) : null}
      {renderResultsPanel()}
    </div>
  )
}