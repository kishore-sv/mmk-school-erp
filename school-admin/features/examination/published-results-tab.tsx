"use client"

import { useCallback, useEffect, useMemo, useState } from "react"

import { ListEmptyState } from "@/components/list-empty-state"
import { StatusBadge } from "@/components/status-badge"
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

const PUBLISHABLE_STATUSES = new Set(["approved"])

function isPublishableStatus(status: string) {
  return PUBLISHABLE_STATUSES.has(status)
}

export function PublishedResultsTab() {
  const scope = useAcademicScope()
  const [examinations, setExaminations] = useState<ExaminationOption[]>([])
  const [examinationId, setExaminationId] = useState("")
  const [published, setPublished] = useState<PublishedItem[]>([])
  const [preview, setPreview] = useState<PublicationPreview | null>(null)
  const [publishing, setPublishing] = useState(false)

  const publishableExaminations = useMemo(
    () => examinations.filter((exam) => isPublishableStatus(exam.status)),
    [examinations],
  )

  const selectedExam = useMemo(
    () => examinations.find((exam) => exam.id === examinationId) ?? null,
    [examinations, examinationId],
  )

  const selectedIsPublished = selectedExam?.status === "published"

  const loadExaminations = useCallback(async (opts?: { silent?: boolean }) => {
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
      const ready = res.items.filter((exam) => isPublishableStatus(exam.status))
      setExaminationId((current) => {
        if (current && ready.some((exam) => exam.id === current)) {
          return current
        }
        return ready[0]?.id ?? ""
      })
    } catch (error) {
      if (!opts?.silent) {
        notifyApiFailure(error, "Examinations could not be loaded.")
      }
    }
  }, [scope.academicYearId, scope.gradeId, scope.sectionId])

  const loadPublished = useCallback(async (opts?: { silent?: boolean }) => {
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
      if (!opts?.silent) {
        notifyApiFailure(error, "Published results could not be loaded.")
      }
    }
  }, [scope.academicYearId, scope.gradeId, scope.sectionId])

  useEffect(() => {
    if (publishing) {
      return
    }
    void loadExaminations()
    void loadPublished()
  }, [loadExaminations, loadPublished, publishing])

  useEffect(() => {
    setPreview(null)
  }, [examinationId])

  async function loadPreview() {
    if (!examinationId || selectedIsPublished) {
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
    if (!examinationId || publishing || selectedIsPublished || !isPublishableStatus(selectedExam?.status ?? "")) {
      return
    }
    setPublishing(true)
    try {
      await api(`/examination/instances/${examinationId}/publish`, { method: "POST", body: "{}" })
      notifySuccess("Results published.")
      setPreview(null)
      setExaminationId("")
      await Promise.all([loadPublished({ silent: true }), loadExaminations({ silent: true })])
    } catch (error) {
      notifyApiFailure(error, "Results could not be published.")
    } finally {
      setPublishing(false)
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
          {publishableExaminations.length === 0 ? (
            <p className="text-muted-foreground text-sm">
              No examinations are ready to publish. Approve all subject marks on the Marks entry &amp; review tab
              first. Examinations that are already published appear in the list below.
            </p>
          ) : (
            <>
              <div className="space-y-1">
                <Label>Examination ready to publish</Label>
                <select
                  className="border-input bg-background h-9 w-full rounded-md border px-3 text-sm sm:max-w-md"
                  value={examinationId}
                  onChange={(event) => setExaminationId(event.target.value)}
                >
                  <option value="">Choose examination</option>
                  {publishableExaminations.map((exam) => (
                    <option key={exam.id} value={exam.id}>
                      {exam.structureName} ({exam.status.replaceAll("_", " ")})
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => void loadPreview()}
                  disabled={!examinationId || publishing}
                >
                  Preview
                </Button>
                <Button
                  type="button"
                  onClick={() => void publishResults()}
                  disabled={!examinationId || publishing}
                >
                  {publishing ? "Publishing…" : "Publish"}
                </Button>
                {selectedExam && isPublishableStatus(selectedExam.status) ? (
                  <StatusBadge value={selectedExam.status} className="ml-1" />
                ) : null}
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
            </>
          )}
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