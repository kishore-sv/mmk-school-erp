"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import { IconChevronLeft, IconChevronRight, IconPlus } from "@tabler/icons-react"

import { PortalEmptyState } from "@/components/portal-empty-state"
import { StatusBadge } from "@/components/status-badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import {
  createTeacherHomework,
  fetchTeacherActiveYear,
  fetchTeacherDailyHomework,
  fetchTeacherScopes,
  publishTeacherHomework,
} from "@/lib/homework/api"
import { formatDisplayDate, formatDisplayDateLong } from "@/lib/format-display-date"
import { notifyApiFailure, notifySuccess } from "@/lib/notify"

function shiftDate(iso: string, days: number) {
  const date = new Date(`${iso}T12:00:00`)
  date.setDate(date.getDate() + days)
  return date.toISOString().slice(0, 10)
}

function todayIso() {
  return new Date().toISOString().slice(0, 10)
}

export function PortalTeacherHomeworkView() {
  const [academicYearId, setAcademicYearId] = useState("")
  const [gradeId, setGradeId] = useState("")
  const [sectionId, setSectionId] = useState("")
  const [date, setDate] = useState(todayIso())
  const [scopes, setScopes] = useState<Awaited<ReturnType<typeof fetchTeacherScopes>> | null>(null)
  const [items, setItems] = useState<Awaited<ReturnType<typeof fetchTeacherDailyHomework>>["items"]>([])
  const [loading, setLoading] = useState(true)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [subjectId, setSubjectId] = useState("")
  const [title, setTitle] = useState("")
  const [description, setDescription] = useState("")
  const [saving, setSaving] = useState(false)

  const sectionOptions = scopes?.sections ?? []
  const subjectOptions = useMemo(() => scopes?.subjectsBySection[sectionId] ?? [], [scopes, sectionId])

  const bootstrap = useCallback(async () => {
    try {
      const year = await fetchTeacherActiveYear()
      setAcademicYearId(year.academicYear.id)
      const scopeResult = await fetchTeacherScopes(year.academicYear.id)
      setScopes(scopeResult)
      const first = scopeResult.sections[0]
      if (first) {
        setGradeId(first.gradeId)
        setSectionId(first.sectionId)
      }
    } catch (error) {
      notifyApiFailure(error, "Homework assignments could not be loaded.")
    }
  }, [])

  const loadDaily = useCallback(async () => {
    if (!academicYearId || !gradeId || !sectionId) {
      setLoading(false)
      return
    }
    setLoading(true)
    try {
      const result = await fetchTeacherDailyHomework({ academicYearId, gradeId, sectionId, date })
      setItems(result.items)
    } catch (error) {
      notifyApiFailure(error, "Homework could not be loaded.")
      setItems([])
    } finally {
      setLoading(false)
    }
  }, [academicYearId, gradeId, sectionId, date])

  useEffect(() => {
    void bootstrap()
  }, [bootstrap])

  useEffect(() => {
    void loadDaily()
  }, [loadDaily])

  useEffect(() => {
    if (subjectOptions[0]) {
      setSubjectId(subjectOptions[0].id)
    }
  }, [subjectOptions])

  async function saveHomework() {
    if (!academicYearId || !gradeId || !sectionId || !subjectId || !title.trim() || !description.trim()) {
      return
    }
    setSaving(true)
    try {
      await createTeacherHomework({
        academicYearId,
        gradeId,
        sectionId,
        subjectId,
        title: title.trim(),
        description: description.trim(),
        homeworkDate: date,
        status: "draft",
      })
      notifySuccess("Homework saved as draft.")
      setDialogOpen(false)
      setTitle("")
      setDescription("")
      await loadDaily()
    } catch (error) {
      notifyApiFailure(error, "Homework could not be saved.")
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end gap-3">
        <FieldBlock label="Section">
          <select
            className="h-9 min-w-52 rounded-lg border bg-background px-2 text-sm"
            value={sectionId}
            onChange={(event) => {
              const value = event.target.value
              setSectionId(value)
              const match = sectionOptions.find((row) => row.sectionId === value)
              if (match) {
                setGradeId(match.gradeId)
              }
            }}
          >
            <option value="">Section</option>
            {sectionOptions.map((row) => (
              <option key={row.sectionId} value={row.sectionId}>
                {row.label}
              </option>
            ))}
          </select>
        </FieldBlock>
        <div className="flex items-center gap-2">
          <Button type="button" variant="outline" size="icon" onClick={() => setDate(shiftDate(date, -1))}>
            <IconChevronLeft className="size-4" />
          </Button>
          <Input type="date" value={date} onChange={(event) => setDate(event.target.value)} />
          <Button type="button" variant="outline" size="icon" onClick={() => setDate(shiftDate(date, 1))}>
            <IconChevronRight className="size-4" />
          </Button>
        </div>
        <Button type="button" variant="link" className="h-auto px-0" onClick={() => setDate(todayIso())}>
          Today · {formatDisplayDate(todayIso())}
        </Button>
        <Button type="button" onClick={() => setDialogOpen(true)} disabled={!sectionId || subjectOptions.length === 0}>
          <IconPlus className="size-4" />
          Add homework
        </Button>
      </div>

      {loading ? <p className="text-sm text-muted-foreground">Loading…</p> : null}
      {!loading && items.length === 0 ? (
        <PortalEmptyState title="No homework for this day" description="Add subject-wise homework for your assigned section." />
      ) : null}

      {!loading && items.length > 0 ? (
        <div className="grid gap-4">
          <p className="text-sm text-muted-foreground">{formatDisplayDateLong(date)}</p>
          {items.map((item) => (
            <Card key={item.id}>
              <CardHeader className="flex-row items-center justify-between gap-3 space-y-0 pb-2">
                <CardTitle className="text-base">{item.subjectName}</CardTitle>
                {"status" in item ? <StatusBadge value={(item as { status: string }).status} /> : null}
              </CardHeader>
              <CardContent className="grid gap-2">
                <p className="font-medium">{item.title}</p>
                <p className="text-sm whitespace-pre-wrap text-muted-foreground">{item.description}</p>
                {"status" in item && (item as { status: string }).status === "draft" ? (
                  <Button
                    type="button"
                    size="sm"
                    className="w-fit"
                    onClick={() =>
                      void publishTeacherHomework(item.id)
                        .then(() => {
                          notifySuccess("Homework published.")
                          void loadDaily()
                        })
                        .catch((error) => notifyApiFailure(error, "Could not publish homework."))
                    }
                  >
                    Publish
                  </Button>
                ) : null}
              </CardContent>
            </Card>
          ))}
        </div>
      ) : null}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add homework</DialogTitle>
          </DialogHeader>
          <HomeworkFormFields
            subjectId={subjectId}
            setSubjectId={setSubjectId}
            subjectOptions={subjectOptions}
            title={title}
            setTitle={setTitle}
            description={description}
            setDescription={setDescription}
          />
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
              Cancel
            </Button>
            <Button type="button" onClick={() => void saveHomework()} disabled={saving}>
              {saving ? "Saving…" : "Save draft"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

function FieldBlock({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-2">
      <Label>{label}</Label>
      {children}
    </div>
  )
}

function HomeworkFormFields(props: {
  subjectId: string
  setSubjectId: (value: string) => void
  subjectOptions: Array<{ id: string; label: string }>
  title: string
  setTitle: (value: string) => void
  description: string
  setDescription: (value: string) => void
}) {
  return (
    <div className="grid gap-4">
      <FieldBlock label="Subject">
        <select
          className="h-9 w-full rounded-lg border bg-background px-2 text-sm"
          value={props.subjectId}
          onChange={(event) => props.setSubjectId(event.target.value)}
        >
          <option value="">Subject</option>
          {props.subjectOptions.map((subject) => (
            <option key={subject.id} value={subject.id}>
              {subject.label}
            </option>
          ))}
        </select>
      </FieldBlock>
      <FieldBlock label="Title">
        <Input value={props.title} onChange={(event) => props.setTitle(event.target.value)} />
      </FieldBlock>
      <FieldBlock label="Instructions">
        <Textarea value={props.description} onChange={(event) => props.setDescription(event.target.value)} rows={4} />
      </FieldBlock>
    </div>
  )
}