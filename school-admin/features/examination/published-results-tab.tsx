"use client"

import { useCallback, useEffect, useState } from "react"

import { ListEmptyState } from "@/components/list-empty-state"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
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

type ExaminationOption = { id: string; structureName: string; status: string }
type PublishedItem = {
  examinationId: string
  examinationName: string
  gradeName: string
  sectionName: string
  publishedAt: string
  versionNumber: number
}

type PublicationPreview = {
  totalStudents: number
  totalSubjects: number
  approvedSubmissions: number
  blockingErrors: string[]
}

export function PublishedResultsTab() {
  const scope = useAcademicScope()
  const [examinations, setExaminations] = useState<ExaminationOption[]>([])
  const [examinationId, setExaminationId] = useState("")
  const [published, setPublished] = useState<PublishedItem[]>([])
  const [preview, setPreview] = useState<PublicationPreview | null>(null)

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
      const res = await api<{ items: ExaminationOption[] }>(`/examination/instances?${params.toString()}`)
      setExaminations(res.items)
      setExaminationId((current) => current || res.items[0]?.id || "")
    } catch (error) {
      notifyApiFailure(error, "Examinations could not be loaded.")
    }
  }, [scope.academicYearId, scope.gradeId, scope.sectionId])

  const loadPublished = useCallback(async () => {
    const params = new URLSearchParams()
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
      const res = await api<{ items: PublishedItem[] }>(`/examination/publications?${params.toString()}`)
      setPublished(res.items)
    } catch (error) {
      notifyApiFailure(error, "Published results could not be loaded.")
    }
  }, [scope.academicYearId, scope.gradeId, scope.sectionId])

  useEffect(() => {
    void loadExaminations()
    void loadPublished()
  }, [loadExaminations, loadPublished])

  async function loadPreview() {
    if (!examinationId) {
      setPreview(null)
      return
    }
    try {
      const res = await api<PublicationPreview>(
        `/examination/publications/preview?examinationId=${encodeURIComponent(examinationId)}`,
      )
      setPreview(res)
    } catch (error) {
      notifyApiFailure(error, "Publication preview could not be loaded.")
    }
  }

  async function publishResults() {
    if (!examinationId) {
      return
    }
    try {
      await api(`/examination/instances/${examinationId}/publish`, { method: "POST", body: "{}" })
      notifySuccess("Results published.")
      await loadPublished()
      await loadExaminations()
    } catch (error) {
      notifyApiFailure(error, "Results could not be published.")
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
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Publish results</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="space-y-1">
            <Label>Examination</Label>
            <select
              className="border-input bg-background h-9 w-full rounded-md border px-3 text-sm sm:max-w-md"
              value={examinationId}
              onChange={(event) => setExaminationId(event.target.value)}
            >
              <option value="">Choose examination</option>
              {examinations.map((exam) => (
                <option key={exam.id} value={exam.id}>
                  {exam.structureName} ({exam.status})
                </option>
              ))}
            </select>
          </div>
          <div className="flex gap-2">
            <Button type="button" variant="outline" onClick={() => void loadPreview()} disabled={!examinationId}>
              Preview
            </Button>
            <Button type="button" onClick={() => void publishResults()} disabled={!examinationId}>
              Publish
            </Button>
          </div>
          {preview ? (
            <div className="text-sm">
              <p>Students: {preview.totalStudents}</p>
              <p>Subjects: {preview.totalSubjects}</p>
              <p>Approved submissions: {preview.approvedSubmissions}</p>
              {preview.blockingErrors.length > 0 ? (
                <p className="text-destructive mt-2">{preview.blockingErrors.join(" ")}</p>
              ) : (
                <p className="text-muted-foreground mt-2">No blocking errors detected.</p>
              )}
            </div>
          ) : null}
        </CardContent>
      </Card>

      {published.length === 0 ? (
        <ListEmptyState
          size="md"
          title="No published results"
          description="Published examinations will appear here after you publish from the form above."
        />
      ) : (
        <Card>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Examination</TableHead>
                  <TableHead>Class / Section</TableHead>
                  <TableHead>Published</TableHead>
                  <TableHead>Version</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {published.map((row) => (
                  <TableRow key={`${row.examinationId}-${row.versionNumber}`}>
                    <TableCell>{row.examinationName}</TableCell>
                    <TableCell>
                      {row.gradeName} / {row.sectionName}
                    </TableCell>
                    <TableCell>{new Date(row.publishedAt).toLocaleString("en-IN")}</TableCell>
                    <TableCell>{row.versionNumber}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
    </div>
  )
}