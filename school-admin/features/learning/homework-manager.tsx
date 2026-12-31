"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import { IconChevronLeft, IconChevronRight, IconPaperclip, IconPlus } from "@tabler/icons-react"

import { ListEmptyState } from "@/components/list-empty-state"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { StatusBadge } from "@/components/status-badge"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Textarea } from "@/components/ui/textarea"
import { academicYearSelectLabel } from "@/lib/academic-year-select-label"
import { api } from "@/lib/api"
import { formatDisplayDate, formatDisplayDateLong } from "@/lib/format-display-date"
import { addDays, schoolToday } from "@/features/timetable/dates"
import {
  archiveHomework,
  createHomework,
  listHomework,
  listHomeworkSubjects,
  publishHomework,
  updateHomework,
} from "@/lib/homework/api"
import type { HomeworkItem, HomeworkSubjectOption } from "@/lib/homework/types"
import {
  HOMEWORK_ATTACHMENT_ACCEPT,
  HOMEWORK_ATTACHMENT_MAX_FILES,
  uploadHomeworkAttachments,
} from "@/lib/homework/upload-attachment"
import { notifyApiFailure, notifySuccess } from "@/lib/notify"
import { sectionSelectLabel } from "@/lib/section-select-label"
import type { AcademicYear, Grade, Section } from "@/features/attendance/attendance-types"

const nativeSelectClass = "h-9 w-full rounded-lg border border-input bg-background px-2 text-sm"

type HomeworkForm = {
  subjectId: string
  title: string
  description: string
  status: "draft" | "published"
}

export function HomeworkManager() {
  const [years, setYears] = useState<AcademicYear[]>([])
  const [grades, setGrades] = useState<Grade[]>([])
  const [sections, setSections] = useState<Section[]>([])
  const [subjects, setSubjects] = useState<HomeworkSubjectOption[]>([])
  const [academicYearId, setAcademicYearId] = useState("")
  const [gradeId, setGradeId] = useState("")
  const [sectionId, setSectionId] = useState("")
  const [date, setDate] = useState(schoolToday())
  const [items, setItems] = useState<HomeworkItem[]>([])
  const [loading, setLoading] = useState(true)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editing, setEditing] = useState<HomeworkItem | null>(null)
  const [form, setForm] = useState<HomeworkForm>({
    subjectId: "",
    title: "",
    description: "",
    status: "published",
  })
  const [saving, setSaving] = useState(false)
  const [attachmentFiles, setAttachmentFiles] = useState<File[]>([])

  const filteredSections = useMemo(
    () => sections.filter((section) => section.academicYearId === academicYearId && section.gradeId === gradeId),
    [sections, academicYearId, gradeId],
  )

  const loadMeta = useCallback(async () => {
    try {
      const [yearsRes, gradesRes] = await Promise.all([
        api<{ academicYears: AcademicYear[] }>("/academic-years"),
        api<{ grades: Grade[] }>("/grades"),
      ])
      setYears(yearsRes.academicYears)
      setGrades(gradesRes.grades)
      const active = yearsRes.academicYears.find((year) => year.status === "active")
      if (active) {
        setAcademicYearId((current) => current || active.id)
      }
    } catch (error) {
      notifyApiFailure(error, "Could not load academic structure.")
    }
  }, [])

  const loadSections = useCallback(async (yearId: string) => {
    if (!yearId) {
      setSections([])
      return
    }
    try {
      const res = await api<{ sections: Section[] }>(`/sections?academicYearId=${yearId}`)
      setSections(res.sections.filter((section) => section.status === "active"))
    } catch (error) {
      notifyApiFailure(error, "Could not load sections.")
    }
  }, [])

  const loadSubjects = useCallback(async () => {
    if (!academicYearId || !gradeId || !sectionId) {
      setSubjects([])
      return
    }
    try {
      const res = await listHomeworkSubjects({ academicYearId, gradeId, sectionId })
      setSubjects(res.subjects)
    } catch (error) {
      notifyApiFailure(error, "Could not load subjects for this section.")
      setSubjects([])
    }
  }, [academicYearId, gradeId, sectionId])

  const loadHomework = useCallback(async () => {
    if (!academicYearId || !gradeId || !sectionId || !date) {
      setItems([])
      setLoading(false)
      return
    }
    setLoading(true)
    try {
      const res = await listHomework({ academicYearId, gradeId, sectionId, date, includeArchived: true })
      setItems(res.items)
    } catch (error) {
      notifyApiFailure(error, "Could not load homework.")
      setItems([])
    } finally {
      setLoading(false)
    }
  }, [academicYearId, gradeId, sectionId, date])

  useEffect(() => {
    void loadMeta()
  }, [loadMeta])

  useEffect(() => {
    void loadSections(academicYearId)
  }, [academicYearId, loadSections])

  useEffect(() => {
    void loadSubjects()
  }, [loadSubjects])

  useEffect(() => {
    void loadHomework()
  }, [loadHomework])

  function openCreate() {
    setEditing(null)
    setForm({ subjectId: subjects[0]?.id ?? "", title: "", description: "", status: "published" })
    setAttachmentFiles([])
    setDialogOpen(true)
  }

  function openEdit(item: HomeworkItem) {
    setEditing(item)
    setForm({
      subjectId: item.subjectId,
      title: item.title,
      description: item.description,
      status: item.status === "archived" ? "draft" : item.status,
    })
    setAttachmentFiles([])
    setDialogOpen(true)
  }

  function addAttachmentFiles(fileList: FileList | null) {
    if (!fileList?.length) {
      return
    }
    setAttachmentFiles((current) => {
      const next = [...current, ...Array.from(fileList)]
      return next.slice(0, HOMEWORK_ATTACHMENT_MAX_FILES)
    })
  }

  async function handleSave() {
    if (!academicYearId || !gradeId || !sectionId || !form.subjectId || !form.title.trim() || !form.description.trim()) {
      notifyApiFailure(new Error("Complete all required fields."), "Could not save homework.")
      return
    }
    setSaving(true)
    try {
      let homeworkId = editing?.id
      if (editing) {
        await updateHomework(editing.id, {
          subjectId: form.subjectId,
          title: form.title.trim(),
          description: form.description.trim(),
          status: form.status,
          homeworkDate: date,
        })
      } else {
        const created = await createHomework({
          academicYearId,
          gradeId,
          sectionId,
          subjectId: form.subjectId,
          title: form.title.trim(),
          description: form.description.trim(),
          homeworkDate: date,
          status: form.status,
        })
        homeworkId = created.homework.id
      }
      if (attachmentFiles.length > 0 && homeworkId) {
        await uploadHomeworkAttachments(homeworkId, attachmentFiles)
      }
      notifySuccess(editing ? "Homework updated." : "Homework added.")
      setDialogOpen(false)
      setAttachmentFiles([])
      await loadHomework()
    } catch (error) {
      notifyApiFailure(error, "Could not save homework.")
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <Card>
        <CardHeader className="gap-2">
          <CardTitle className="text-base">Filters</CardTitle>
          <CardDescription>
            Daily subject-wise homework for a class section. Dates use the school calendar (DD/MM/YYYY).
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <FilterField label="Academic year">
            <select
              className={nativeSelectClass}
              value={academicYearId}
              onChange={(event) => setAcademicYearId(event.target.value)}
            >
              <option value="">Select year</option>
              {years.map((year) => (
                <option key={year.id} value={year.id}>
                  {academicYearSelectLabel(year)}
                </option>
              ))}
            </select>
          </FilterField>
          <FilterField label="Class">
            <select
              className={nativeSelectClass}
              value={gradeId}
              onChange={(event) => {
                setGradeId(event.target.value)
                setSectionId("")
              }}
            >
              <option value="">Select class</option>
              {grades.map((grade) => (
                <option key={grade.id} value={grade.id}>
                  {grade.name}
                </option>
              ))}
            </select>
          </FilterField>
          <FilterField label="Section">
            <select
              className={nativeSelectClass}
              value={sectionId}
              disabled={!gradeId}
              onChange={(event) => setSectionId(event.target.value)}
            >
              <option value="">Select section</option>
              {filteredSections.map((section) => (
                <option key={section.id} value={section.id}>
                  {sectionSelectLabel(section, grades)}
                </option>
              ))}
            </select>
          </FilterField>
          <FilterField label="Homework date">
            <FilterField label="">
              <div className="flex items-center gap-2">
                <Button type="button" variant="outline" size="icon" aria-label="Previous day" onClick={() => setDate(addDays(date, -1))}>
                  <IconChevronLeft className="size-4" />
                </Button>
                <Input type="date" value={date} onChange={(event) => setDate(event.target.value)} className="min-w-0 flex-1" />
                <Button type="button" variant="outline" size="icon" aria-label="Next day" onClick={() => setDate(addDays(date, 1))}>
                  <IconChevronRight className="size-4" />
                </Button>
              </div>
              <Button type="button" variant="link" className="h-auto px-0 text-sm" onClick={() => setDate(schoolToday())}>
                Today · {formatDisplayDate(schoolToday())}
              </Button>
            </FilterField>
          </FilterField>
        </CardContent>
      </Card>

      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          {formatDisplayDateLong(date)} · {items.length} subject {items.length === 1 ? "entry" : "entries"}
        </p>
        <Button type="button" onClick={openCreate} disabled={!academicYearId || !sectionId || subjects.length === 0}>
          <IconPlus className="size-4" />
          Add homework
        </Button>
      </div>

      {loading ? <p className="text-sm text-muted-foreground">Loading homework…</p> : null}
      {!loading && items.length === 0 ? (
        <ListEmptyState title="No homework for this day" description="Add subject-wise homework for the selected section and date." />
      ) : null}

      {!loading && items.length > 0 ? (
        <Card>
          <CardContent className="pt-6">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Subject</TableHead>
                  <TableHead>Title</TableHead>
                  <TableHead>Teacher</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {items.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell className="font-medium whitespace-normal">
                      {item.subjectName}
                      <span className="mt-0.5 block text-xs text-muted-foreground">{item.subjectCode}</span>
                    </TableCell>
                    <TableCell className="max-w-md whitespace-normal">
                      <p className="font-medium">
                        {item.title}
                        {item.attachments.length > 0 ? (
                          <IconPaperclip className="text-muted-foreground ml-1.5 inline size-4 align-text-bottom" aria-hidden />
                        ) : null}
                      </p>
                      <p className="mt-1 text-sm text-muted-foreground line-clamp-2">{item.description}</p>
                      {item.attachments.length > 0 ? (
                        <p className="text-muted-foreground mt-1 text-xs">
                          {item.attachments.map((file) => file.displayName).join(", ")}
                        </p>
                      ) : null}
                    </TableCell>
                    <TableCell>{item.teacherName ?? "-"}</TableCell>
                    <TableCell>
                      <StatusBadge value={item.status} />
                    </TableCell>
                    <TableCell className="text-right">
                      <RowActions
                        item={item}
                        onEdit={() => openEdit(item)}
                        onPublish={async () => {
                          try {
                            await publishHomework(item.id)
                            notifySuccess("Homework published.")
                            await loadHomework()
                          } catch (error) {
                            notifyApiFailure(error, "Could not publish homework.")
                          }
                        }}
                        onArchive={async () => {
                          try {
                            await archiveHomework(item.id)
                            notifySuccess("Homework archived.")
                            await loadHomework()
                          } catch (error) {
                            notifyApiFailure(error, "Could not archive homework.")
                          }
                        }}
                      />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      ) : null}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{editing ? "Edit homework" : "Add homework"}</DialogTitle>
            <DialogDescription>
              {formatDisplayDate(date)} · subjects listed are configured for this section.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4">
            <FilterField label="Subject">
              <select
                className={nativeSelectClass}
                value={form.subjectId}
                onChange={(event) => setForm((current) => ({ ...current, subjectId: event.target.value }))}
              >
                <option value="">Select subject</option>
                {subjects.map((subject) => (
                  <option key={subject.id} value={subject.id}>
                    {subject.name} ({subject.code})
                  </option>
                ))}
              </select>
            </FilterField>
            <FilterField label="Title">
              <Input value={form.title} onChange={(event) => setForm((current) => ({ ...current, title: event.target.value }))} />
            </FilterField>
            <FilterField label="Instructions">
              <Textarea
                value={form.description}
                onChange={(event) => setForm((current) => ({ ...current, description: event.target.value }))}
                rows={5}
              />
            </FilterField>
            <FilterField label="Visibility">
              <select
                className={nativeSelectClass}
                value={form.status}
                onChange={(event) =>
                  setForm((current) => ({ ...current, status: event.target.value as "draft" | "published" }))
                }
              >
                <option value="published">Published (visible to students and parents)</option>
                <option value="draft">Draft</option>
              </select>
            </FilterField>
            <FilterField label="Attachments (optional)">
              <Input
                type="file"
                multiple
                accept={HOMEWORK_ATTACHMENT_ACCEPT}
                onChange={(event) => {
                  addAttachmentFiles(event.target.files)
                  event.target.value = ""
                }}
              />
              <p className="text-muted-foreground text-xs">
                PDF or images, up to 8 MB each, {HOMEWORK_ATTACHMENT_MAX_FILES} files max per save. Students and parents
                can download after publish.
              </p>
              {editing && editing.attachments.length > 0 ? (
                <div className="mt-2 space-y-1">
                  <p className="text-muted-foreground text-xs font-medium uppercase tracking-wide">Already attached</p>
                  <ul className="text-muted-foreground space-y-1 text-sm">
                    {editing.attachments.map((file) => (
                      <li key={file.id} className="flex items-center gap-1.5">
                        <IconPaperclip className="size-4 shrink-0" aria-hidden />
                        {file.displayName}
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
              {attachmentFiles.length > 0 ? (
                <ul className="mt-2 space-y-1 text-sm">
                  {attachmentFiles.map((file, index) => (
                    <li key={`${file.name}-${file.size}-${index}`} className="flex items-center justify-between gap-2">
                      <span className="truncate">{file.name}</span>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="h-7 shrink-0 px-2"
                        onClick={() => setAttachmentFiles((current) => current.filter((_, i) => i !== index))}
                      >
                        Remove
                      </Button>
                    </li>
                  ))}
                </ul>
              ) : null}
            </FilterField>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
              Cancel
            </Button>
            <Button type="button" onClick={() => void handleSave()} disabled={saving}>
              {saving ? "Saving…" : editing ? "Save changes" : "Add homework"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

function FilterField({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-2">
      {label ? <Label>{label}</Label> : null}
      {children}
    </div>
  )
}

function RowActions({
  item,
  onEdit,
  onPublish,
  onArchive,
}: {
  item: HomeworkItem
  onEdit: () => void
  onPublish: () => void
  onArchive: () => void
}) {
  return (
    <div className="flex flex-wrap justify-end gap-2">
      <Button type="button" variant="outline" size="sm" onClick={onEdit} disabled={item.status === "archived"}>
        Edit
      </Button>
      {item.status === "draft" ? (
        <Button type="button" size="sm" onClick={() => void onPublish()}>
          Publish
        </Button>
      ) : null}
      {item.status !== "archived" ? (
        <Button type="button" variant="destructive" size="sm" onClick={() => void onArchive()}>
          Archive
        </Button>
      ) : null}
    </div>
  )
}