"use client"

import { useCallback, useEffect, useState } from "react"

import { PortalAttendanceRegisterTable } from "@/features/attendance/portal-attendance-register-table"
import { PortalEmptyState } from "@/components/portal-empty-state"
import { usePortalSession } from "@/components/portal-session-provider"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Skeleton } from "@/components/ui/skeleton"
import type {
  AttendanceDayContext,
  AttendanceSession,
  ClassTeacherSection,
  StudentRegisterRow,
} from "@/features/attendance/attendance-types"
import { portalApi } from "@/lib/api"
import { formatDisplayDateLong } from "@/lib/format-display-date"
import { notifyApiFailure, notifySuccess } from "@/lib/notify"
import { schoolToday } from "@/lib/timetable-dates"

type SectionsResponse = {
  academicYear: { id: string; name: string }
  sections: ClassTeacherSection[]
}

type RegisterResponse = {
  context: AttendanceDayContext
  section: { label: string }
  session: AttendanceSession | null
  students: StudentRegisterRow[]
}

export function PortalClassTeacherAttendance() {
  const { user, ready } = usePortalSession()
  const [meta, setMeta] = useState<SectionsResponse | null>(null)
  const [sectionId, setSectionId] = useState("")
  const [date, setDate] = useState(schoolToday())
  const [context, setContext] = useState<AttendanceDayContext | null>(null)
  const [session, setSession] = useState<AttendanceSession | null>(null)
  const [students, setStudents] = useState<StudentRegisterRow[]>([])
  const [sectionLabel, setSectionLabel] = useState("")
  const [loadingMeta, setLoadingMeta] = useState(true)
  const [loadingRegister, setLoadingRegister] = useState(false)
  const [saving, setSaving] = useState(false)

  const readOnly = !context?.canMarkAttendance || session?.status === "submitted"

  const loadMeta = useCallback(async () => {
    setLoadingMeta(true)
    try {
      const result = await portalApi<SectionsResponse>("/attendance/class-teacher/sections")
      setMeta(result)
      setSectionId((current) => current || result.sections[0]?.sectionId || "")
    } catch (caught) {
      notifyApiFailure(caught, "Could not load your class assignments")
      setMeta(null)
    } finally {
      setLoadingMeta(false)
    }
  }, [])

  const loadRegister = useCallback(async () => {
    if (!sectionId || !date) {
      return
    }
    setLoadingRegister(true)
    try {
      const result = await portalApi<RegisterResponse>(
        `/attendance/class-teacher/register?sectionId=${encodeURIComponent(sectionId)}&date=${encodeURIComponent(date)}`,
      )
      setContext(result.context)
      setSession(result.session)
      setStudents(result.students)
      setSectionLabel(result.section.label)
    } catch (caught) {
      notifyApiFailure(caught, "Could not load the attendance register")
    } finally {
      setLoadingRegister(false)
    }
  }, [date, sectionId])

  useEffect(() => {
    if (!ready || !user) {
      return
    }
    void loadMeta()
  }, [loadMeta, ready, user])

  useEffect(() => {
    if (!sectionId) {
      return
    }
    void loadRegister()
  }, [loadRegister, sectionId, date])

  async function saveRegister(submit: boolean) {
    if (!meta?.academicYear.id || !sectionId) {
      return
    }
    setSaving(true)
    try {
      const body = {
        academicYearId: meta.academicYear.id,
        sectionId,
        date,
        records: students.map((student) => ({
          enrollmentId: student.enrollmentId,
          status: student.status,
        })),
      }
      const saved = await portalApi<RegisterResponse>("/attendance/class-teacher/register", {
        method: "PUT",
        body: JSON.stringify(body),
      })
      if (submit) {
        const submitted = await portalApi<RegisterResponse>("/attendance/class-teacher/register/submit", {
          method: "POST",
          body: JSON.stringify({
            academicYearId: meta.academicYear.id,
            sectionId,
            date,
          }),
        })
        setSession(submitted.session)
        setStudents(submitted.students)
        setContext(submitted.context)
        notifySuccess("Student attendance submitted for the day.")
      } else {
        if (saved.session) {
          setSession(saved.session)
        }
        setStudents(saved.students)
        setContext(saved.context)
        notifySuccess("Attendance saved.")
      }
    } catch (caught) {
      notifyApiFailure(caught, submit ? "Could not submit attendance" : "Could not save attendance")
    } finally {
      setSaving(false)
    }
  }

  function markAllPresent() {
    setStudents((rows) => rows.map((row) => ({ ...row, status: "present" as const })))
  }

  if (!ready) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-64 w-full" />
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Attendance</h1>
        <p className="text-muted-foreground mt-1 text-sm">
          Mark daily attendance for the class or section where you are the assigned class teacher.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Daily student attendance</CardTitle>
          <p className="text-muted-foreground text-sm">
            Same register as school admin: one mark per student per day. Only submitted registers are visible to
            students and parents.
          </p>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-2">
          <div className="grid gap-1.5">
            <Label htmlFor="portal-attendance-section">Class section</Label>
            <select
              id="portal-attendance-section"
              className="h-9 w-full rounded-lg border bg-background px-2 text-sm disabled:opacity-50"
              value={sectionId}
              disabled={loadingMeta || !meta?.sections.length}
              onChange={(event) => setSectionId(event.target.value)}
            >
              <option value="">Select section</option>
              {(meta?.sections ?? []).map((section) => (
                <option key={section.sectionId} value={section.sectionId}>
                  {section.label}
                </option>
              ))}
            </select>
            {meta && meta.sections.length === 0 && !loadingMeta ? (
              <p className="text-muted-foreground text-xs">No class teacher assignment for the active year.</p>
            ) : null}
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="portal-attendance-date">Date</Label>
            <Input
              id="portal-attendance-date"
              type="date"
              value={date}
              onChange={(event) => setDate(event.target.value)}
            />
          </div>
        </CardContent>
      </Card>

      {!loadingMeta && meta?.sections.length === 0 ? (
        <PortalEmptyState
          title="No class to mark"
          description="Ask your school admin to assign you as class teacher for a section."
        />
      ) : null}

      {context && sectionId ? (
        <Card>
          <CardContent className="flex flex-wrap items-center justify-between gap-3 pt-6">
            <div>
              <div className="font-medium">{sectionLabel || "Select a section"}</div>
              <div className="text-muted-foreground text-sm">{formatDisplayDateLong(date)}</div>
              {context.blockReason ? (
                <p className="text-destructive mt-1 text-sm">{context.blockReason}</p>
              ) : (
                <p className="text-muted-foreground mt-1 text-sm">Register status: {session?.status ?? "not started"}.</p>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              <Button type="button" variant="outline" disabled={readOnly || students.length === 0} onClick={markAllPresent}>
                Mark all present
              </Button>
              <Button
                type="button"
                variant="secondary"
                disabled={readOnly || saving || !sectionId}
                onClick={() => void saveRegister(false)}
              >
                Save draft
              </Button>
              <Button type="button" disabled={readOnly || saving || !sectionId} onClick={() => void saveRegister(true)}>
                Save &amp; submit
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : null}

      {loadingRegister ? (
        <Skeleton className="h-48 w-full" />
      ) : !sectionId ? (
        <PortalEmptyState title="Choose a section" description="Pick a class section and date to open the register." />
      ) : (
        <PortalAttendanceRegisterTable
          rows={students.map((student) => ({
            id: student.enrollmentId,
            primaryLabel: student.displayName,
            secondaryLabel: `Roll ${student.rollNumber}`,
            status: student.status,
          }))}
          disabled={readOnly}
          onStatusChange={(enrollmentId, status) => {
            setStudents((rows) => rows.map((row) => (row.enrollmentId === enrollmentId ? { ...row, status } : row)))
          }}
        />
      )}
    </div>
  )
}