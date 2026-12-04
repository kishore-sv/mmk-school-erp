"use client"

import { useCallback, useEffect, useRef, useState } from "react"

import { ConfirmDialog } from "@/components/confirm-dialog"
import { ListEmptyState } from "@/components/list-empty-state"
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
import { api } from "@/lib/api"
import { isExaminationScopeNotFoundError } from "@/lib/format-api-error"
import { notifyApiFailure, notifyError, notifySuccess } from "@/lib/notify"

import { AcademicScopeFilters } from "./academic-scope-filters"
import { useAcademicScope } from "./use-academic-scope"

type StructureEntry = {
  id: string
  name: string
  code: string | null
  displayOrder: number
  description: string | null
  category: string | null
  status: string
}

type StructureDetail = {
  entry: StructureEntry
  subjects: Array<{
    id: string
    subjectId: string
    subjectName: string
    maxMarks: number
    passingMarks: number | null
    includeInFinal: boolean
    components: Array<{ name: string; maxMarks: number }>
  }>
}

export function ExamStructuresTab() {
  const scope = useAcademicScope()
  const [entries, setEntries] = useState<StructureEntry[]>([])
  const [loading, setLoading] = useState(false)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [detail, setDetail] = useState<StructureDetail | null>(null)
  const [formOpen, setFormOpen] = useState(false)
  const [editEntryOpen, setEditEntryOpen] = useState(false)
  const [editingEntryId, setEditingEntryId] = useState<string | null>(null)
  const [copyOpen, setCopyOpen] = useState(false)
  const [pending, setPending] = useState(false)
  const [entryForm, setEntryForm] = useState({
    name: "",
    code: "",
    displayOrder: "0",
    description: "",
    category: "",
  })
  const [subjectForm, setSubjectForm] = useState({
    subjectId: "",
    maxMarks: "50",
    passingMarks: "",
  })
  const [editingSubjectId, setEditingSubjectId] = useState<string | null>(null)
  const loadEntriesRequestRef = useRef(0)

  const loadEntries = useCallback(async () => {
    if (!scope.scopeReady) {
      setEntries([])
      return
    }
    const requestId = ++loadEntriesRequestRef.current
    setLoading(true)
    try {
      const res = await api<{ entries: StructureEntry[] }>(
        `/examination/structure-entries?academicYearId=${scope.academicYearId}&gradeId=${scope.gradeId}&sectionId=${scope.sectionId}`,
      )
      if (requestId !== loadEntriesRequestRef.current) {
        return
      }
      setEntries(res.entries)
    } catch (error) {
      if (requestId !== loadEntriesRequestRef.current) {
        return
      }
      setEntries([])
      if (isExaminationScopeNotFoundError(error)) {
        return
      }
      notifyApiFailure(error, "Exam structures could not be loaded.")
    } finally {
      if (requestId === loadEntriesRequestRef.current) {
        setLoading(false)
      }
    }
  }, [scope.scopeReady, scope.academicYearId, scope.gradeId, scope.sectionId])

  const loadDetail = useCallback(async (entryId: string) => {
    try {
      const res = await api<StructureDetail>(`/examination/structure-entries/${entryId}`)
      setDetail(res)
      setSelectedId(entryId)
    } catch (error) {
      notifyApiFailure(error, "Structure details could not be loaded.")
    }
  }, [])

  useEffect(() => {
    void loadEntries()
    setDetail(null)
    setSelectedId(null)
  }, [loadEntries])

  function openCreateEntrySheet() {
    setEditingEntryId(null)
    setEntryForm({ name: "", code: "", displayOrder: "0", description: "", category: "" })
    setFormOpen(true)
  }

  function openEditEntrySheet(entry: StructureEntry) {
    setEditingEntryId(entry.id)
    setEntryForm({
      name: entry.name,
      code: entry.code ?? "",
      displayOrder: String(entry.displayOrder),
      description: entry.description ?? "",
      category: entry.category ?? "",
    })
    setEditEntryOpen(true)
  }

  async function saveEntry(event: React.FormEvent) {
    event.preventDefault()
    if (
      !editingEntryId &&
      (!scope.academicYearId || !scope.gradeId || !scope.sectionId)
    ) {
      return
    }
    const entryIdBeingSaved = editingEntryId
    setPending(true)
    try {
      if (entryIdBeingSaved) {
        await api(`/examination/structure-entries/${entryIdBeingSaved}`, {
          method: "PATCH",
          body: JSON.stringify({
            name: entryForm.name,
            code: entryForm.code,
            displayOrder: Number(entryForm.displayOrder) || 0,
            description: entryForm.description || undefined,
            category: entryForm.category || undefined,
          }),
        })
        notifySuccess("Examination structure updated.")
        setEditEntryOpen(false)
        setEditingEntryId(null)
      } else {
        await api("/examination/structure-entries", {
          method: "POST",
          body: JSON.stringify({
            academicYearId: scope.academicYearId,
            gradeId: scope.gradeId,
            sectionId: scope.sectionId,
            name: entryForm.name,
            code: entryForm.code || undefined,
            displayOrder: Number(entryForm.displayOrder) || 0,
            description: entryForm.description || undefined,
            category: entryForm.category || undefined,
          }),
        })
        notifySuccess("Examination structure saved.")
        setFormOpen(false)
      }
      setEntryForm({ name: "", code: "", displayOrder: "0", description: "", category: "" })
      await loadEntries()
      if (entryIdBeingSaved && detail?.entry.id === entryIdBeingSaved) {
        await loadDetail(entryIdBeingSaved)
      }
    } catch (error) {
      notifyApiFailure(error, entryIdBeingSaved ? "Structure could not be updated." : "Structure could not be saved.")
    } finally {
      setPending(false)
    }
  }

  type SubjectPayload = {
    subjectId: string
    maxMarks: number
    passingMarks?: number
    includeInFinal?: boolean
    components?: Array<{ name: string; maxMarks: number }>
  }

  function subjectsFromDetail(subjects: StructureDetail["subjects"]): SubjectPayload[] {
    return subjects.map((row) => ({
      subjectId: row.subjectId,
      maxMarks: row.maxMarks,
      passingMarks: row.passingMarks ?? undefined,
      includeInFinal: row.includeInFinal,
      components: row.components.map((component) => ({ name: component.name, maxMarks: component.maxMarks })),
    }))
  }

  async function persistSubjects(entryId: string, subjects: SubjectPayload[]) {
    await api(`/examination/structure-entries/${entryId}/subjects`, {
      method: "PUT",
      body: JSON.stringify({ subjects }),
    })
  }

  function resetSubjectForm() {
    setSubjectForm({ subjectId: "", maxMarks: "50", passingMarks: "" })
    setEditingSubjectId(null)
  }

  function beginEditSubject(subject: StructureDetail["subjects"][number]) {
    setEditingSubjectId(subject.subjectId)
    setSubjectForm({
      subjectId: subject.subjectId,
      maxMarks: String(subject.maxMarks),
      passingMarks: subject.passingMarks != null ? String(subject.passingMarks) : "",
    })
  }

  async function saveSubject(event: React.FormEvent) {
    event.preventDefault()
    if (!detail || !subjectForm.subjectId) {
      return
    }
    const maxMarks = Number(subjectForm.maxMarks)
    if (!Number.isFinite(maxMarks) || maxMarks < 1) {
      return
    }
    setPending(true)
    try {
      const base = subjectsFromDetail(detail.subjects)
      const payload: SubjectPayload = {
        subjectId: subjectForm.subjectId,
        maxMarks,
        passingMarks: subjectForm.passingMarks ? Number(subjectForm.passingMarks) : undefined,
      }
      let subjects: SubjectPayload[]
      if (editingSubjectId) {
        subjects = base.map((row) => (row.subjectId === editingSubjectId ? payload : row))
        if (editingSubjectId !== subjectForm.subjectId) {
          subjects = base
            .filter((row) => row.subjectId !== editingSubjectId)
            .concat(payload)
        }
      } else {
        if (base.some((row) => row.subjectId === subjectForm.subjectId)) {
          notifyError("Duplicate subject", "This subject is already in the structure.")
          setPending(false)
          return
        }
        subjects = [...base, payload]
      }
      await persistSubjects(detail.entry.id, subjects)
      notifySuccess(editingSubjectId ? "Subject updated." : "Subject added.")
      await loadDetail(detail.entry.id)
      resetSubjectForm()
    } catch (error) {
      notifyApiFailure(error, "Subjects could not be saved.")
    } finally {
      setPending(false)
    }
  }

  async function removeSubject(subjectId: string) {
    if (!detail) {
      return
    }
    setPending(true)
    try {
      const subjects = subjectsFromDetail(detail.subjects).filter((row) => row.subjectId !== subjectId)
      await persistSubjects(detail.entry.id, subjects)
      notifySuccess("Subject removed.")
      await loadDetail(detail.entry.id)
      if (editingSubjectId === subjectId) {
        resetSubjectForm()
      }
    } catch (error) {
      notifyApiFailure(error, "Subject could not be removed.")
    } finally {
      setPending(false)
    }
  }

  async function copyStructure() {
    if (!scope.academicYearId || !scope.gradeId || !scope.sectionId) {
      return
    }
    setPending(true)
    try {
      const res = await api<{ summary: Array<{ created: number; skipped: number }> }>(
        "/examination/structure-entries/copy",
        {
          method: "POST",
          body: JSON.stringify({
            sourceAcademicYearId: scope.academicYearId,
            sourceGradeId: scope.gradeId,
            sourceSectionId: scope.sectionId,
            destinations: [
              {
                academicYearId: scope.academicYearId,
                gradeId: scope.gradeId,
                sectionId: scope.sectionId,
              },
            ],
            conflictMode: "skip",
          }),
        },
      )
      const created = res.summary.reduce((sum, row) => sum + row.created, 0)
      notifySuccess(created > 0 ? `Copied ${created} structure entries.` : "No new entries were copied.")
      setCopyOpen(false)
      await loadEntries()
    } catch (error) {
      notifyApiFailure(error, "Structure could not be copied.")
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
      <div className="flex flex-wrap gap-2">
        <Button type="button" onClick={openCreateEntrySheet} disabled={!scope.scopeReady}>
          Add examination
        </Button>
        <Button type="button" variant="outline" onClick={() => setCopyOpen(true)} disabled={!scope.scopeReady}>
          Copy exam structure
        </Button>
      </div>
      {loading ? (
        <p className="text-muted-foreground text-sm">Loading structures...</p>
      ) : entries.length === 0 ? (
        <ListEmptyState
          size="md"
          title="No exam structure"
          description="Choose a class and section, then add examinations for this academic year."
        />
      ) : (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Exam pattern</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Examination</TableHead>
                  <TableHead>Code</TableHead>
                  <TableHead>Order</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {entries.map((entry) => (
                  <TableRow key={entry.id}>
                    <TableCell>{entry.name}</TableCell>
                    <TableCell>{entry.code ?? "-"}</TableCell>
                    <TableCell>{entry.displayOrder}</TableCell>
                    <TableCell>
                      <StatusBadge value={entry.status} />
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex flex-wrap justify-end gap-2">
                        <Button type="button" size="sm" variant="outline" onClick={() => openEditEntrySheet(entry)}>
                          Edit
                        </Button>
                        <Button type="button" size="sm" variant="outline" onClick={() => void loadDetail(entry.id)}>
                          Configure subjects
                        </Button>
                      </div>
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
          <CardHeader>
            <CardTitle className="text-base">{detail.entry.name} - subjects</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {detail.subjects.length === 0 ? (
              <ListEmptyState
                title="No subjects configured"
                description="Add subjects below to define marks and passing criteria for this examination."
              />
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Subject</TableHead>
                    <TableHead>Max marks</TableHead>
                    <TableHead>Passing</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {detail.subjects.map((subject) => (
                    <TableRow key={subject.id}>
                      <TableCell>{subject.subjectName}</TableCell>
                      <TableCell>{subject.maxMarks}</TableCell>
                      <TableCell>{subject.passingMarks ?? "-"}</TableCell>
                      <TableCell className="text-right">
                        <div className="flex flex-wrap justify-end gap-2">
                          <Button type="button" size="sm" variant="outline" onClick={() => beginEditSubject(subject)}>
                            Edit
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            disabled={pending}
                            onClick={() => void removeSubject(subject.subjectId)}
                          >
                            Remove
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
            <form className="grid gap-3 sm:grid-cols-4" onSubmit={saveSubject}>
              <div className="space-y-1 sm:col-span-2">
                <Label>Subject</Label>
                <select
                  className="border-input bg-background h-9 w-full rounded-md border px-3 text-sm"
                  value={subjectForm.subjectId}
                  disabled={Boolean(editingSubjectId)}
                  onChange={(event) => setSubjectForm((value) => ({ ...value, subjectId: event.target.value }))}
                >
                  <option value="">Choose subject</option>
                  {scope.subjects.map((subject) => (
                    <option key={subject.id} value={subject.id}>
                      {subject.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <Label>Max marks</Label>
                <Input
                  value={subjectForm.maxMarks}
                  onChange={(event) => setSubjectForm((value) => ({ ...value, maxMarks: event.target.value }))}
                />
              </div>
              <div className="space-y-1">
                <Label>Passing marks</Label>
                <Input
                  value={subjectForm.passingMarks}
                  onChange={(event) => setSubjectForm((value) => ({ ...value, passingMarks: event.target.value }))}
                />
              </div>
              <div className="flex flex-wrap items-end gap-2 sm:col-span-4">
                <Button type="submit" disabled={pending}>
                  {editingSubjectId ? "Update subject" : "Add subject"}
                </Button>
                {editingSubjectId ? (
                  <Button type="button" variant="outline" disabled={pending} onClick={resetSubjectForm}>
                    Cancel
                  </Button>
                ) : null}
              </div>
            </form>
          </CardContent>
        </Card>
      ) : null}

      <Sheet open={formOpen} onOpenChange={setFormOpen}>
        <SheetContent className="flex w-full flex-col gap-0 overflow-y-auto sm:max-w-md">
          <SheetHeader className="border-b px-6 py-4 pr-12">
            <SheetTitle>Add examination</SheetTitle>
            <SheetDescription>Define an examination slot for this class and section pattern.</SheetDescription>
          </SheetHeader>
          <form className="space-y-4 px-6 py-6" onSubmit={saveEntry}>
            <div className="space-y-1">
              <Label>Name</Label>
              <Input value={entryForm.name} onChange={(event) => setEntryForm((v) => ({ ...v, name: event.target.value }))} />
            </div>
            <div className="space-y-1">
              <Label>Code</Label>
              <Input value={entryForm.code} onChange={(event) => setEntryForm((v) => ({ ...v, code: event.target.value }))} />
            </div>
            <div className="space-y-1">
              <Label>Display order</Label>
              <Input
                value={entryForm.displayOrder}
                onChange={(event) => setEntryForm((v) => ({ ...v, displayOrder: event.target.value }))}
              />
            </div>
            <Button type="submit" disabled={pending}>
              Save
            </Button>
          </form>
        </SheetContent>
      </Sheet>

      <Sheet
        open={editEntryOpen}
        onOpenChange={(value) => {
          setEditEntryOpen(value)
          if (!value) {
            setEditingEntryId(null)
          }
        }}
      >
        <SheetContent className="flex w-full flex-col gap-0 overflow-y-auto sm:max-w-md">
          <SheetHeader className="border-b px-6 py-4 pr-12">
            <SheetTitle>Edit examination structure</SheetTitle>
            <SheetDescription>Update the name, code, and display order for this exam slot.</SheetDescription>
          </SheetHeader>
          <form className="space-y-4 px-6 py-6" onSubmit={saveEntry}>
            <div className="space-y-1">
              <Label>Name</Label>
              <Input value={entryForm.name} onChange={(event) => setEntryForm((v) => ({ ...v, name: event.target.value }))} />
            </div>
            <div className="space-y-1">
              <Label>Code</Label>
              <Input value={entryForm.code} onChange={(event) => setEntryForm((v) => ({ ...v, code: event.target.value }))} />
            </div>
            <div className="space-y-1">
              <Label>Display order</Label>
              <Input
                value={entryForm.displayOrder}
                onChange={(event) => setEntryForm((v) => ({ ...v, displayOrder: event.target.value }))}
              />
            </div>
            <Button type="submit" disabled={pending}>
              Save changes
            </Button>
          </form>
        </SheetContent>
      </Sheet>

      <ConfirmDialog
        open={copyOpen}
        onOpenChange={setCopyOpen}
        title="Copy exam structure"
        description="Copy from the currently selected class and section. Existing examinations with the same name will be skipped."
        confirmLabel="Copy"
        pending={pending}
        onConfirm={() => void copyStructure()}
      />
    </div>
  )
}