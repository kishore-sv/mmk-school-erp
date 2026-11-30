"use client"

import { useCallback, useEffect, useState } from "react"
import { IconChevronRight } from "@tabler/icons-react"

import { PortalEmptyState } from "@/components/portal-empty-state"
import { StatusBadge } from "@/components/status-badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import type { TeacherMarksQueue, TeacherMarksSubmission } from "@/features/marks/marks-types"
import { portalApi } from "@/lib/api"
import { notifyApiFailure, notifySuccess } from "@/lib/notify"

function formatWindow(iso: string | null) {
  if (!iso) {
    return null
  }
  try {
    return new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short" }).format(new Date(iso))
  } catch {
    return iso
  }
}

export function PortalTeacherMarksView() {
  const [queue, setQueue] = useState<TeacherMarksQueue | null>(null)
  const [queueLoading, setQueueLoading] = useState(true)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [detail, setDetail] = useState<TeacherMarksSubmission | null>(null)
  const [detailLoading, setDetailLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  const loadQueue = useCallback(async () => {
    setQueueLoading(true)
    try {
      const result = await portalApi<TeacherMarksQueue>("/marks/queue")
      setQueue(result)
      setSelectedId((current) => {
        if (current && result.items.some((item) => item.submissionId === current)) {
          return current
        }
        return result.items.find((item) => item.editable)?.submissionId ?? result.items[0]?.submissionId ?? null
      })
    } catch (caught) {
      notifyApiFailure(caught, "Marks assignments could not be loaded")
      setQueue(null)
      setSelectedId(null)
    } finally {
      setQueueLoading(false)
    }
  }, [])

  const loadDetail = useCallback(async (submissionId: string) => {
    setDetailLoading(true)
    try {
      const result = await portalApi<TeacherMarksSubmission>(`/marks/submissions/${submissionId}`)
      setDetail(result)
    } catch (caught) {
      notifyApiFailure(caught, "Marks sheet could not be loaded")
      setDetail(null)
    } finally {
      setDetailLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadQueue()
  }, [loadQueue])

  useEffect(() => {
    if (!selectedId) {
      setDetail(null)
      return
    }
    void loadDetail(selectedId)
  }, [loadDetail, selectedId])

  async function saveDraft() {
    if (!detail?.editable) {
      return
    }
    setSaving(true)
    try {
      const result = await portalApi<TeacherMarksSubmission>(`/marks/submissions/${detail.submissionId}/draft`, {
        method: "PUT",
        body: JSON.stringify({
          results: detail.students.map((student) => ({
            studentEnrollmentId: student.enrollmentId,
            status: student.status,
            marksObtained: student.marksObtained,
          })),
        }),
      })
      setDetail(result)
      notifySuccess("Draft saved", "Your marks are saved but not submitted for review yet.")
      await loadQueue()
    } catch (caught) {
      notifyApiFailure(caught, "Marks could not be saved")
    } finally {
      setSaving(false)
    }
  }

  async function submitMarks() {
    if (!detail?.editable) {
      return
    }
    setSubmitting(true)
    try {
      await portalApi<TeacherMarksSubmission>(`/marks/submissions/${detail.submissionId}/draft`, {
        method: "PUT",
        body: JSON.stringify({
          results: detail.students.map((student) => ({
            studentEnrollmentId: student.enrollmentId,
            status: student.status,
            marksObtained: student.marksObtained,
          })),
        }),
      })
      const result = await portalApi<TeacherMarksSubmission>(`/marks/submissions/${detail.submissionId}/submit`, {
        method: "POST",
        body: "{}",
      })
      setDetail(result)
      notifySuccess("Marks submitted", "The school admin can now review and approve your submission.")
      await loadQueue()
    } catch (caught) {
      notifyApiFailure(caught, "Marks could not be submitted")
    } finally {
      setSubmitting(false)
    }
  }

  const selectedMeta = queue?.items.find((item) => item.submissionId === selectedId)

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Marks &amp; progress</h1>
        <p className="text-muted-foreground mt-1 text-sm">
          Enter marks for subjects assigned to you while marks entry is open for the active academic year.
          {queue?.academicYearName ? ` · ${queue.academicYearName}` : ""}
        </p>
      </div>

      {queueLoading ? (
        <Skeleton className="h-72 w-full" />
      ) : !queue || queue.items.length === 0 ? (
        <PortalEmptyState
          title="No marks assignments"
          description="When the school opens marks entry on an examination and you are the subject teacher, your assignments will appear here."
        />
      ) : (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,300px)_1fr]">
          <Card className="h-fit">
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Your assignments</CardTitle>
              <CardDescription>Subjects where you are the evaluator.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-1 p-2 pt-0">
              {queue.items.map((item) => (
                <Button
                  key={item.submissionId}
                  type="button"
                  variant={selectedId === item.submissionId ? "secondary" : "ghost"}
                  className="h-auto w-full justify-between px-3 py-2 text-left"
                  onClick={() => setSelectedId(item.submissionId)}
                >
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{item.subjectName}</span>
                    <span className="text-muted-foreground block truncate text-xs">
                      {item.examinationName} · {item.gradeName} {item.sectionName}
                    </span>
                    <span className="text-muted-foreground block text-xs">
                      {item.enteredStudents}/{item.eligibleStudents} entered · <StatusBadge value={item.submissionStatus} className="ml-0 inline-flex text-[10px]" />
                    </span>
                  </span>
                  <IconChevronRight className="text-muted-foreground size-4 shrink-0" />
                </Button>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <CardTitle className="text-base">
                  {detail?.subjectName ?? selectedMeta?.subjectName ?? "Marks sheet"}
                </CardTitle>
                {detail || selectedMeta ? (
                  <CardDescription className="space-y-1">
                    <span className="block">
                      {detail?.examinationName ?? selectedMeta?.examinationName}
                      {detail?.classLabel ? ` · ${detail.classLabel}` : selectedMeta ? ` · ${selectedMeta.gradeName} ${selectedMeta.sectionName}` : ""}
                    </span>
                    {detail?.maxMarks ? <span className="block">Maximum marks: {detail.maxMarks}</span> : null}
                    {detail?.marksEntryOpensAt && detail.marksEntryClosesAt ? (
                      <span className="block">
                        Entry window: {formatWindow(detail.marksEntryOpensAt)} – {formatWindow(detail.marksEntryClosesAt)}
                      </span>
                    ) : null}
                    {detail?.returnReason ? (
                      <span className="text-amber-700 dark:text-amber-400 block">Returned: {detail.returnReason}</span>
                    ) : null}
                  </CardDescription>
                ) : null}
              </div>
              {detail?.editable ? (
                <div className="flex flex-wrap gap-2">
                  <Button type="button" variant="outline" disabled={saving || submitting} onClick={() => void saveDraft()}>
                    {saving ? "Saving…" : "Save draft"}
                  </Button>
                  <Button type="button" disabled={saving || submitting} onClick={() => void submitMarks()}>
                    {submitting ? "Submitting…" : "Submit for review"}
                  </Button>
                </div>
              ) : detail ? (
                <StatusBadge value={detail.status} />
              ) : null}
            </CardHeader>
            <CardContent>
              {detailLoading ? (
                <Skeleton className="h-48 w-full" />
              ) : !detail ? (
                <PortalEmptyState title="Select an assignment" description="Choose a subject from the list to enter marks." />
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Student</TableHead>
                      <TableHead>Roll</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Marks</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {detail.students.map((student) => (
                      <TableRow key={student.enrollmentId}>
                        <TableCell className="font-medium">{student.studentName}</TableCell>
                        <TableCell>{student.rollNumber || "—"}</TableCell>
                        <TableCell>
                          <select
                            className="border-input bg-background h-8 rounded-md border px-2 text-sm"
                            value={student.status}
                            disabled={!detail.editable}
                            onChange={(event) =>
                              setDetail((current) =>
                                current
                                  ? {
                                      ...current,
                                      students: current.students.map((row) =>
                                        row.enrollmentId === student.enrollmentId
                                          ? {
                                              ...row,
                                              status: event.target.value,
                                              marksObtained: event.target.value === "present" ? row.marksObtained : null,
                                            }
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
                        <TableCell className="text-right">
                          <Input
                            className="ml-auto h-8 w-24 text-right tabular-nums"
                            type="number"
                            min={0}
                            max={detail.maxMarks}
                            value={student.marksObtained ?? ""}
                            disabled={!detail.editable || student.status !== "present"}
                            onChange={(event) =>
                              setDetail((current) =>
                                current
                                  ? {
                                      ...current,
                                      students: current.students.map((row) =>
                                        row.enrollmentId === student.enrollmentId
                                          ? {
                                              ...row,
                                              marksObtained: event.target.value === "" ? null : Number(event.target.value),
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
              )}
              {!detail?.editable && detail ? (
                <p className="text-muted-foreground mt-4 text-sm">
                  This sheet is read-only. The school may return it for correction if changes are needed.
                </p>
              ) : null}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  )
}