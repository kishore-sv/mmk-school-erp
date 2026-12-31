"use client"

import { useCallback, useEffect, useMemo, useState } from "react"

import { ListEmptyState } from "@/components/list-empty-state"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { academicYearSelectLabel } from "@/lib/academic-year-select-label"
import { api } from "@/lib/api"
import { formatDisplayDateLong } from "@/lib/format-display-date"
import { notifyApiFailure, notifySuccess } from "@/lib/notify"
import { schoolToday } from "@/features/timetable/dates"
import { sectionSelectLabel } from "@/features/student-management/student-types"
import { IconDownload } from "@tabler/icons-react"

import { AttendanceExportDialog } from "./attendance-export-dialog"
import { AttendanceRegisterTable } from "./attendance-register-table"
import {
  type AcademicYear,
  type AttendanceDayContext,
  type AttendanceRecordStatus,
  type AttendanceSession,
  type Grade,
  type Section,
} from "./attendance-types"

type StudentRow = {
  enrollmentId: string
  studentId: string
  rollNumber: string
  displayName: string
  status: AttendanceRecordStatus
}

export function StudentAttendanceRegister() {
  const [years, setYears] = useState<AcademicYear[]>([])
  const [grades, setGrades] = useState<Grade[]>([])
  const [sections, setSections] = useState<Section[]>([])
  const [academicYearId, setAcademicYearId] = useState("")
  const [gradeId, setGradeId] = useState("")
  const [sectionId, setSectionId] = useState("")
  const [date, setDate] = useState(schoolToday())
  const [context, setContext] = useState<AttendanceDayContext | null>(null)
  const [session, setSession] = useState<AttendanceSession | null>(null)
  const [students, setStudents] = useState<StudentRow[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [sectionLabel, setSectionLabel] = useState("")
  const [exportOpen, setExportOpen] = useState(false)

  const filteredSections = useMemo(
    () => sections.filter((section) => section.academicYearId === academicYearId && section.gradeId === gradeId),
    [sections, academicYearId, gradeId],
  )

  const readOnly = !context?.canMarkAttendance || session?.status === "submitted"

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

  const loadRegister = useCallback(async () => {
    if (!academicYearId || !sectionId || !date) {
      setLoading(false)
      return
    }
    setLoading(true)
    try {
      const res = await api<{
        context: AttendanceDayContext
        section: { label: string }
        session: AttendanceSession | null
        students: StudentRow[]
      }>(
        `/attendance/students/register?academicYearId=${encodeURIComponent(academicYearId)}&sectionId=${encodeURIComponent(sectionId)}&date=${encodeURIComponent(date)}`,
      )
      setContext(res.context)
      setSession(res.session)
      setStudents(res.students)
      setSectionLabel(res.section.label)
    } catch (error) {
      notifyApiFailure(error, "Could not load the attendance register.")
    } finally {
      setLoading(false)
    }
  }, [academicYearId, sectionId, date])

  useEffect(() => {
    void loadMeta()
  }, [loadMeta])

  useEffect(() => {
    void loadSections(academicYearId)
  }, [academicYearId, loadSections])

  useEffect(() => {
    void loadRegister()
  }, [loadRegister])

  async function saveRegister(submit: boolean) {
    if (!academicYearId || !sectionId) {
      return
    }
    setSaving(true)
    try {
      const body = {
        academicYearId,
        sectionId,
        date,
        records: students.map((student) => ({
          enrollmentId: student.enrollmentId,
          status: student.status,
        })),
      }
      const saved = await api<{
        students: StudentRow[]
        session: AttendanceSession | null
        context: AttendanceDayContext
      }>("/attendance/students/register", { method: "PUT", body: JSON.stringify(body) })
      if (submit) {
        const submitted = await api<{
          session: AttendanceSession
          students: StudentRow[]
          context: AttendanceDayContext
        }>("/attendance/students/register/submit", {
          method: "POST",
          body: JSON.stringify({ academicYearId, sectionId, date }),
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
    } catch (error) {
      notifyApiFailure(error, submit ? "Could not submit attendance." : "Could not save attendance.")
    } finally {
      setSaving(false)
    }
  }

  function markAllPresent() {
    setStudents((rows) => rows.map((row) => ({ ...row, status: "present" as const })))
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex justify-end">
        <Button className="cursor-pointer" type="button" variant="secondary" onClick={() => setExportOpen(true)}>
          <IconDownload data-icon="inline-start" />
          Export report
        </Button>
      </div>
      <AttendanceExportDialog kind="student" open={exportOpen} onOpenChange={setExportOpen} />
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Daily student attendance</CardTitle>
          <p className="text-muted-foreground text-sm">
            One mark per student per day. Choose Present (full day) or Present (half day) for how long the student attended.
            Period-wise attendance will be added later.
          </p>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          <div className="grid gap-1.5">
            <Label htmlFor="student-attendance-year">Academic year</Label>
            <select
              id="student-attendance-year"
              className="h-9 w-full rounded-lg border bg-background px-2 text-sm"
              value={academicYearId}
              onChange={(event) => {
                setAcademicYearId(event.target.value)
                setGradeId("")
                setSectionId("")
              }}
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
            <Label htmlFor="student-attendance-grade">Class</Label>
            <select
              id="student-attendance-grade"
              className="h-9 w-full rounded-lg border bg-background px-2 text-sm"
              value={gradeId}
              onChange={(event) => {
                setGradeId(event.target.value)
                setSectionId("")
              }}
            >
              <option value="">Select class</option>
              {grades
                .filter((grade) => grade.status === "active")
                .map((grade) => (
                  <option key={grade.id} value={grade.id}>
                    {grade.name}
                  </option>
                ))}
            </select>
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="student-attendance-section">Section</Label>
            <select
              id="student-attendance-section"
              className="h-9 w-full rounded-lg border bg-background px-2 text-sm"
              value={sectionId}
              onChange={(event) => setSectionId(event.target.value)}
            >
              <option value="">Select section</option>
              {filteredSections.map((section) => (
                <option key={section.id} value={section.id}>
                  {sectionSelectLabel(section, grades)}
                </option>
              ))}
            </select>
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="student-attendance-date">Date</Label>
            <Input id="student-attendance-date" type="date" value={date} onChange={(event) => setDate(event.target.value)} />
          </div>
        </CardContent>
      </Card>

      {context && (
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
              <Button type="button" variant="secondary" disabled={readOnly || saving || !sectionId} onClick={() => void saveRegister(false)}>
                Save draft
              </Button>
              <Button type="button" disabled={readOnly || saving || !sectionId} onClick={() => void saveRegister(true)}>
                Save &amp; submit
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {loading ? (
        <p className="text-muted-foreground text-sm">Loading register…</p>
      ) : !sectionId ? (
        <ListEmptyState title="Choose a section" description="Pick the class, section, and date to open the daily register." />
      ) : (
        <AttendanceRegisterTable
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