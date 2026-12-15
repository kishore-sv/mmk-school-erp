"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import { IconChevronLeft, IconChevronRight, IconPlus, IconX } from "@tabler/icons-react"

import { PortalEmptyState } from "@/components/portal-empty-state"
import { StatusBadge } from "@/components/status-badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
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
import { notifyApiFailure, notifyError, notifySuccess } from "@/lib/notify"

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
  const [composing, setComposing] = useState(false)
  const [subjectId, setSubjectId] = useState("")
  const [title, setTitle] = useState("")
  const [description, setDescription] = useState("")
  const [saving, setSaving] = useState(false)

  const sectionOptions = scopes?.sections ?? []
  const subjectOptions = useMemo(() => scopes?.subjectsBySection[sectionId] ?? [], [scopes, sectionId])
  const sectionLabel = sectionOptions.find((row) => row.sectionId === sectionId)?.label ?? "this section"
  const selectedSubjectLabel = subjectOptions.find((subject) => subject.id === subjectId)?.label ?? null
  const subjectsSummary =
    subjectOptions.length > 0 ? subjectOptions.map((subject) => subject.label).join(", ") : null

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
    if (subjectOptions.length === 0) {
      setSubjectId("")
      return
    }
    setSubjectId((current) => {
      if (current && subjectOptions.some((subject) => subject.id === current)) {
        return current
      }
      return subjectOptions[0].id
    })
  }, [subjectOptions])

  async function saveHomework() {
    if (!academicYearId || !gradeId || !sectionId) {
      notifyError("Section required", "Choose a section before saving homework.")
      return
    }
    if (!subjectId) {
      notifyError("Subject required", "Choose a subject you teach in this section.")
      return
    }
    if (!title.trim()) {
      notifyError("Title required", "Enter a homework title.")
      return
    }
    if (!description.trim()) {
      notifyError("Instructions required", "Enter what students should do.")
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
      setComposing(false)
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
      {sectionOptions.length > 0 ? (
        <ScopeChipGroup
          label="Section"
          options={sectionOptions.map((row) => ({ id: row.sectionId, label: row.label }))}
          value={sectionId}
          onChange={(value) => {
            setSectionId(value)
            const match = sectionOptions.find((row) => row.sectionId === value)
            if (match) {
              setGradeId(match.gradeId)
            }
          }}
        />
      ) : null}

      {sectionId ? (
        <div className="grid gap-2">
          <Label className="text-muted-foreground text-xs uppercase tracking-wide">Your subjects</Label>
          {subjectOptions.length === 0 ? (
            <p className="text-muted-foreground text-sm">
              No subjects are assigned to you for {sectionLabel}. Contact the school office if this looks wrong.
            </p>
          ) : (
            <>
              <p className="text-muted-foreground text-sm">
                {subjectsSummary
                  ? `You teach ${subjectsSummary} in ${sectionLabel}. Pick a subject, choose the date, then add homework.`
                  : `Pick a subject for ${sectionLabel}.`}
              </p>
              <ScopeChipGroup
                label=""
                options={subjectOptions}
                value={subjectId}
                onChange={setSubjectId}
              />
              {selectedSubjectLabel ? (
                <p className="text-muted-foreground text-xs">Selected: {selectedSubjectLabel}</p>
              ) : null}
            </>
          )}
        </div>
      ) : null}

      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" variant="outline" size="icon" onClick={() => setDate(shiftDate(date, -1))}>
          <IconChevronLeft className="size-4" />
        </Button>
        <Input type="date" value={date} onChange={(event) => setDate(event.target.value)} className="w-auto" />
        <Button type="button" variant="outline" size="icon" onClick={() => setDate(shiftDate(date, 1))}>
          <IconChevronRight className="size-4" />
        </Button>
        <Button type="button" variant="link" className="h-auto px-0" onClick={() => setDate(todayIso())}>
          Today · {formatDisplayDate(todayIso())}
        </Button>
      </div>

      <Button
        type="button"
        onClick={() => setComposing((value) => !value)}
        disabled={!subjectId || subjectOptions.length === 0}
        className="w-fit"
      >
        {composing ? <IconX className="size-4" /> : <IconPlus className="size-4" />}
        {composing ? "Cancel" : "Add homework"}
      </Button>

      {composing ? (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">New homework</CardTitle>
            {selectedSubjectLabel ? (
              <p className="text-muted-foreground text-sm">
                {selectedSubjectLabel} · {formatDisplayDate(date)}
              </p>
            ) : null}
          </CardHeader>
          <CardContent className="grid gap-4">
            <FieldBlock label="Title">
              <Input value={title} onChange={(event) => setTitle(event.target.value)} />
            </FieldBlock>
            <FieldBlock label="Instructions">
              <Textarea value={description} onChange={(event) => setDescription(event.target.value)} rows={4} />
            </FieldBlock>
            <Button type="button" onClick={() => void saveHomework()} disabled={saving}>
              {saving ? "Saving…" : "Save draft"}
            </Button>
          </CardContent>
        </Card>
      ) : null}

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
    </div>
  )
}

function ScopeChipGroup({
  label,
  options,
  value,
  onChange,
}: {
  label: string
  options: Array<{ id: string; label: string }>
  value: string
  onChange: (id: string) => void
}) {
  return (
    <div className="grid gap-2">
      {label ? <Label className="text-muted-foreground text-xs uppercase tracking-wide">{label}</Label> : null}
      <div className="flex flex-wrap gap-2">
        {options.map((option) => {
          const selected = option.id === value
          return (
            <Button
              key={option.id}
              type="button"
              size="sm"
              variant={selected ? "default" : "outline"}
              className="rounded-full"
              onClick={() => onChange(option.id)}
            >
              {option.label}
            </Button>
          )
        })}
      </div>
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