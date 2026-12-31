"use client"

import { useCallback, useEffect, useState } from "react"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { academicYearSelectLabel } from "@/lib/academic-year-select-label"
import { api } from "@/lib/api"
import { formatDisplayDateLong } from "@/lib/format-display-date"
import { notifyApiFailure, notifySuccess } from "@/lib/notify"
import { schoolToday } from "@/features/timetable/dates"
import { IconDownload } from "@tabler/icons-react"

import { AttendanceExportDialog } from "./attendance-export-dialog"
import { AttendanceRegisterTable } from "./attendance-register-table"
import {
  type AcademicYear,
  type AttendanceDayContext,
  type AttendanceRecordStatus,
  type AttendanceSession,
} from "./attendance-types"

type TeacherRow = {
  staffProfileId: string
  employeeId: string
  displayName: string
  designation: string
  employmentStatus: string
  status: AttendanceRecordStatus
}

export function TeacherAttendanceRegister() {
  const [years, setYears] = useState<AcademicYear[]>([])
  const [academicYearId, setAcademicYearId] = useState("")
  const [date, setDate] = useState(schoolToday())
  const [context, setContext] = useState<AttendanceDayContext | null>(null)
  const [session, setSession] = useState<AttendanceSession | null>(null)
  const [teachers, setTeachers] = useState<TeacherRow[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [exportOpen, setExportOpen] = useState(false)

  const readOnly = !context?.canMarkAttendance || session?.status === "submitted"

  const loadMeta = useCallback(async () => {
    try {
      const res = await api<{ academicYears: AcademicYear[] }>("/academic-years")
      setYears(res.academicYears)
      const active = res.academicYears.find((year) => year.status === "active")
      if (active) {
        setAcademicYearId((current) => current || active.id)
      }
    } catch (error) {
      notifyApiFailure(error, "Could not load academic years.")
    }
  }, [])

  const loadRegister = useCallback(async () => {
    if (!academicYearId || !date) {
      setLoading(false)
      return
    }
    setLoading(true)
    try {
      const res = await api<{
        context: AttendanceDayContext
        session: AttendanceSession | null
        teachers: TeacherRow[]
      }>(
        `/attendance/teachers/register?academicYearId=${encodeURIComponent(academicYearId)}&date=${encodeURIComponent(date)}`,
      )
      setContext(res.context)
      setSession(res.session)
      setTeachers(res.teachers)
    } catch (error) {
      notifyApiFailure(error, "Could not load teacher attendance.")
    } finally {
      setLoading(false)
    }
  }, [academicYearId, date])

  useEffect(() => {
    void loadMeta()
  }, [loadMeta])

  useEffect(() => {
    void loadRegister()
  }, [loadRegister])

  async function saveRegister(submit: boolean) {
    if (!academicYearId) {
      return
    }
    setSaving(true)
    try {
      const body = {
        academicYearId,
        date,
        records: teachers.map((teacher) => ({
          staffProfileId: teacher.staffProfileId,
          status: teacher.status,
        })),
      }
      const saved = await api<{
        teachers: TeacherRow[]
        session: AttendanceSession | null
        context: AttendanceDayContext
      }>("/attendance/teachers/register", { method: "PUT", body: JSON.stringify(body) })
      if (submit) {
        const submitted = await api<{
          session: AttendanceSession | null
          teachers: TeacherRow[]
          context: AttendanceDayContext
        }>("/attendance/teachers/register/submit", {
          method: "POST",
          body: JSON.stringify({ academicYearId, date }),
        })
        setSession(submitted.session)
        setTeachers(submitted.teachers)
        setContext(submitted.context)
        notifySuccess("Teacher attendance submitted for the day.")
      } else {
        if (saved.session) {
          setSession(saved.session)
        }
        setTeachers(saved.teachers)
        setContext(saved.context)
        notifySuccess("Teacher attendance saved.")
      }
    } catch (error) {
      notifyApiFailure(error, submit ? "Could not submit attendance." : "Could not save attendance.")
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex justify-end">
        <Button className="cursor-pointer" type="button" variant="secondary" onClick={() => setExportOpen(true)}>
          <IconDownload data-icon="inline-start" />
          Export report
        </Button>
      </div>
      <AttendanceExportDialog kind="teacher" open={exportOpen} onOpenChange={setExportOpen} />
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Daily teacher attendance</CardTitle>
          <p className="text-muted-foreground text-sm">
            Mark whether each teacher attended a full day or half day, or was absent, on leave, and so on.
          </p>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-2">
          <div className="grid gap-1.5">
            <Label htmlFor="teacher-attendance-year">Academic year</Label>
            <select
              id="teacher-attendance-year"
              className="h-9 w-full rounded-lg border bg-background px-2 text-sm"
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
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="teacher-attendance-date">Date</Label>
            <Input id="teacher-attendance-date" type="date" value={date} onChange={(event) => setDate(event.target.value)} />
          </div>
        </CardContent>
      </Card>

      {context && (
        <Card>
          <CardContent className="flex flex-wrap items-center justify-between gap-3 pt-6">
            <div>
              <div className="font-medium">All teachers</div>
              <div className="text-muted-foreground text-sm">{formatDisplayDateLong(date)}</div>
              {context.blockReason ? (
                <p className="text-destructive mt-1 text-sm">{context.blockReason}</p>
              ) : (
                <p className="text-muted-foreground mt-1 text-sm">Register status: {session?.status ?? "not started"}.</p>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="outline"
                disabled={readOnly || teachers.length === 0}
                onClick={() =>
                  setTeachers((rows) => rows.map((row) => ({ ...row, status: "present" as const })))
                }
              >
                Mark all present
              </Button>
              <Button type="button" variant="secondary" disabled={readOnly || saving} onClick={() => void saveRegister(false)}>
                Save draft
              </Button>
              <Button type="button" disabled={readOnly || saving} onClick={() => void saveRegister(true)}>
                Save &amp; submit
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {loading ? (
        <p className="text-muted-foreground text-sm">Loading register…</p>
      ) : (
        <AttendanceRegisterTable
          rows={teachers.map((teacher) => ({
            id: teacher.staffProfileId,
            primaryLabel: teacher.displayName,
            secondaryLabel: `${teacher.designation} · ${teacher.employeeId}`,
            status: teacher.status,
          }))}
          disabled={readOnly}
          onStatusChange={(staffProfileId, status) => {
            setTeachers((rows) =>
              rows.map((row) => (row.staffProfileId === staffProfileId ? { ...row, status } : row)),
            )
          }}
        />
      )}
    </div>
  )
}