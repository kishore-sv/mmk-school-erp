"use client"

import { useCallback, useEffect, useMemo, useState } from "react"

import { Button } from "@/components/ui/button"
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
import { NativeSelect } from "@/components/ui/native-select"
import { academicYearSelectRecord } from "@/lib/academic-year-select-label"
import { api } from "@/lib/api"
import { downloadSchoolPost } from "@/lib/download-api"
import { formatDisplayDate } from "@/lib/format-display-date"
import { notifyApiFailure, notifySuccess } from "@/lib/notify"
import { sectionSelectLabel } from "@/lib/section-select-label"
import { schoolToday } from "@/features/timetable/dates"

import type { AcademicYear, Grade, Section } from "../student-management/student-types"
import type { Department, TeacherListItem } from "../teacher-management/teacher-types"

type Kind = "student" | "teacher"

type PreviewPayload = {
  preview: {
    recordCount: number
    reportTitle: string
    academicYearName: string
    fromDate: string
    toDate: string
    fromDateDisplay: string
    toDateDisplay: string
    filterSummary: string
    formatLabel: string
    applicableSchoolDays: number
    summary: {
      markedRecords: number
      presentRecords: number
      attendancePercentage: number | null
    }
  }
}

const STUDENT_REPORT_TYPES: Array<{ value: string; label: string }> = [
  { value: "daily", label: "Daily attendance report" },
  { value: "date_range", label: "Date range attendance report" },
  { value: "monthly_summary", label: "Monthly attendance summary" },
  { value: "student_wise", label: "Student-wise attendance report" },
  { value: "class_wise", label: "Class-wise attendance report" },
]

const TEACHER_REPORT_TYPES: Array<{ value: string; label: string }> = [
  { value: "daily", label: "Daily attendance report" },
  { value: "date_range", label: "Date range attendance report" },
  { value: "monthly_summary", label: "Monthly attendance summary" },
  { value: "teacher_wise", label: "Teacher-wise attendance report" },
]

function monthStart(iso: string): string {
  return `${iso.slice(0, 7)}-01`
}

type StudentListItem = {
  enrollmentId: string
  displayName: string
  rollNumber: string
}

export function AttendanceExportDialog({
  kind,
  open,
  onOpenChange,
}: {
  kind: Kind
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const today = schoolToday()
  const pathBase = kind === "student" ? "/attendance/students/export" : "/attendance/teachers/export"

  const [years, setYears] = useState<AcademicYear[]>([])
  const [grades, setGrades] = useState<Grade[]>([])
  const [sections, setSections] = useState<Section[]>([])
  const [departments, setDepartments] = useState<Department[]>([])
  const [students, setStudents] = useState<StudentListItem[]>([])
  const [teachers, setTeachers] = useState<TeacherListItem[]>([])

  const [reportType, setReportType] = useState(kind === "student" ? "date_range" : "date_range")
  const [format, setFormat] = useState<"pdf" | "xlsx" | "csv">("pdf")
  const [academicYearId, setAcademicYearId] = useState("")
  const [gradeId, setGradeId] = useState("")
  const [sectionId, setSectionId] = useState("")
  const [enrollmentId, setEnrollmentId] = useState("")
  const [staffProfileId, setStaffProfileId] = useState("")
  const [departmentId, setDepartmentId] = useState("")
  const [fromDate, setFromDate] = useState(monthStart(today))
  const [toDate, setToDate] = useState(today)
  const [preview, setPreview] = useState<PreviewPayload["preview"] | null>(null)
  const [previewLoading, setPreviewLoading] = useState(false)
  const [downloading, setDownloading] = useState(false)

  useEffect(() => {
    if (!open) {
      return
    }
    void api<{ academicYears: AcademicYear[] }>("/academic-years")
      .then((data) => {
        setYears(data.academicYears)
        const active = data.academicYears.find((year) => year.status === "active")
        setAcademicYearId((current) => current || active?.id || "")
      })
      .catch((caught) => notifyApiFailure(caught, "Academic years could not be loaded."))
    if (kind === "student") {
      void api<{ grades: Grade[] }>("/grades")
        .then((data) => setGrades(data.grades))
        .catch(() => setGrades([]))
    }
    if (kind === "teacher") {
      void api<{ departments: Department[] }>("/departments")
        .then((data) => setDepartments(data.departments))
        .catch(() => setDepartments([]))
      void api<{ teachers: TeacherListItem[] }>("/teachers?pageSize=200&status=active&employmentStatus=active")
        .then((data) => setTeachers(data.teachers))
        .catch(() => setTeachers([]))
    }
  }, [open, kind])

  useEffect(() => {
    if (!open || kind !== "student" || !academicYearId) {
      setSections([])
      return
    }
    void api<{ sections: Section[] }>(`/sections?academicYearId=${encodeURIComponent(academicYearId)}`)
      .then((data) => setSections(data.sections.filter((section) => section.status === "active")))
      .catch(() => setSections([]))
  }, [open, kind, academicYearId])

  useEffect(() => {
    if (!open || kind !== "student" || !academicYearId) {
      setStudents([])
      return
    }
    const params = new URLSearchParams({ page: "1", pageSize: "200", status: "active", academicYearId })
    if (gradeId) {
      params.set("gradeId", gradeId)
    }
    if (sectionId) {
      params.set("sectionId", sectionId)
    }
    void api<{ students: Array<{ id: string; displayName: string; rollNumber: string; enrollmentId: string }> }>(
      `/students?${params.toString()}`,
    )
      .then((data) =>
        setStudents(
          data.students.map((student) => ({
            enrollmentId: student.enrollmentId,
            displayName: student.displayName,
            rollNumber: student.rollNumber,
          })),
        ),
      )
      .catch(() => setStudents([]))
  }, [open, kind, academicYearId, gradeId, sectionId])

  const filteredSections = useMemo(
    () => sections.filter((section) => (!gradeId ? true : section.gradeId === gradeId)),
    [sections, gradeId],
  )

  useEffect(() => {
    if (reportType === "daily") {
      setToDate(fromDate)
    }
  }, [reportType, fromDate])

  const buildBody = useCallback(() => {
    const base = {
      reportType,
      format,
      academicYearId,
      fromDate,
      toDate: reportType === "daily" ? fromDate : toDate,
    }
    if (kind === "student") {
      return {
        ...base,
        gradeId: gradeId || undefined,
        sectionId: sectionId || undefined,
        enrollmentId: enrollmentId || undefined,
      }
    }
    return {
      ...base,
      staffProfileId: staffProfileId || undefined,
      departmentId: departmentId || undefined,
    }
  }, [
    kind,
    reportType,
    format,
    academicYearId,
    fromDate,
    toDate,
    gradeId,
    sectionId,
    enrollmentId,
    staffProfileId,
    departmentId,
  ])

  const datesValid = Boolean(academicYearId && fromDate && toDate && fromDate <= toDate)

  useEffect(() => {
    if (!open || !datesValid) {
      setPreview(null)
      return
    }
    setPreviewLoading(true)
    const timer = window.setTimeout(() => {
      void api<PreviewPayload>(`${pathBase}/preview`, {
        method: "POST",
        body: JSON.stringify(buildBody()),
      })
        .then((data) => setPreview(data.preview))
        .catch(() => setPreview(null))
        .finally(() => setPreviewLoading(false))
    }, 350)
    return () => window.clearTimeout(timer)
  }, [open, pathBase, buildBody, datesValid])

  const reportTypeLabel = (kind === "student" ? STUDENT_REPORT_TYPES : TEACHER_REPORT_TYPES).find(
    (option) => option.value === reportType,
  )?.label

  const runDownload = async () => {
    if (!datesValid) {
      return
    }
    setDownloading(true)
    try {
      const body = buildBody()
      const fallback =
        kind === "student"
          ? `MMK_Student_Attendance_${body.fromDate}_to_${body.toDate}.${format === "csv" ? "csv" : format === "pdf" ? "pdf" : "xlsx"}`
          : `MMK_Teacher_Attendance_${body.fromDate}_to_${body.toDate}.${format === "csv" ? "csv" : format === "pdf" ? "pdf" : "xlsx"}`
      await downloadSchoolPost(pathBase, body, fallback)
      notifySuccess("Download started")
      onOpenChange(false)
    } catch (caught) {
      notifyApiFailure(caught, "Export failed")
    } finally {
      setDownloading(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Export attendance report</DialogTitle>
          <DialogDescription>
            Generate PDF, Excel, or CSV from submitted attendance registers. Draft-only marks are not included.
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <FilterField label="Report type">
              <NativeSelect value={reportType} onChange={(event) => setReportType(event.target.value)}>
                {(kind === "student" ? STUDENT_REPORT_TYPES : TEACHER_REPORT_TYPES).map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </NativeSelect>
            </FilterField>
            <FilterField label="Academic year">
              <NativeSelect
                value={academicYearId}
                onChange={(event) => {
                  setAcademicYearId(event.target.value)
                  setGradeId("")
                  setSectionId("")
                  setEnrollmentId("")
                }}
              >
                <option value="">Select year</option>
                {Object.entries(academicYearSelectRecord(years)).map(([id, label]) => (
                  <option key={id} value={id}>
                    {label}
                  </option>
                ))}
              </NativeSelect>
            </FilterField>

            {kind === "student" && (
              <>
                <FilterField label="Class">
                  <NativeSelect
                    value={gradeId}
                    onChange={(event) => {
                      setGradeId(event.target.value)
                      setSectionId("")
                      setEnrollmentId("")
                    }}
                  >
                    <option value="">All classes</option>
                    {grades
                      .filter((grade) => grade.status === "active")
                      .map((grade) => (
                        <option key={grade.id} value={grade.id}>
                          {grade.name}
                        </option>
                      ))}
                  </NativeSelect>
                </FilterField>
                <FilterField label="Section">
                  <NativeSelect
                    value={sectionId}
                    onChange={(event) => {
                      setSectionId(event.target.value)
                      setEnrollmentId("")
                    }}
                  >
                    <option value="">All sections</option>
                    {filteredSections.map((section) => (
                      <option key={section.id} value={section.id}>
                        {sectionSelectLabel(section, grades)}
                      </option>
                    ))}
                  </NativeSelect>
                </FilterField>
                <FilterField label="Student (optional)">
                  <NativeSelect value={enrollmentId} onChange={(event) => setEnrollmentId(event.target.value)}>
                    <option value="">All students</option>
                    {students.map((student) => (
                      <option key={student.enrollmentId} value={student.enrollmentId}>
                        {student.displayName} · Roll {student.rollNumber}
                      </option>
                    ))}
                  </NativeSelect>
                </FilterField>
              </>
            )}

            {kind === "teacher" && (
              <>
                <FilterField label="Department (optional)">
                  <NativeSelect value={departmentId} onChange={(event) => setDepartmentId(event.target.value)}>
                    <option value="">All departments</option>
                    {departments.map((dept) => (
                      <option key={dept.id} value={dept.id}>
                        {dept.name}
                      </option>
                    ))}
                  </NativeSelect>
                </FilterField>
                <FilterField label="Teacher (optional)">
                  <NativeSelect value={staffProfileId} onChange={(event) => setStaffProfileId(event.target.value)}>
                    <option value="">All teachers</option>
                    {teachers.map((teacher) => (
                      <option key={teacher.id} value={teacher.id}>
                        {teacher.displayName} · {teacher.employeeId}
                      </option>
                    ))}
                  </NativeSelect>
                </FilterField>
              </>
            )}

            <FilterField label={reportType === "daily" ? "Date" : "Start date"}>
              <Input type="date" value={fromDate} onChange={(event) => setFromDate(event.target.value)} />
              <p className="text-muted-foreground text-xs">{formatDisplayDate(fromDate)}</p>
            </FilterField>
            {reportType !== "daily" && (
              <FilterField label="End date">
                <Input type="date" value={toDate} onChange={(event) => setToDate(event.target.value)} />
                <p className="text-muted-foreground text-xs">{formatDisplayDate(toDate)}</p>
              </FilterField>
            )}

            <FilterField label="File format">
              <NativeSelect value={format} onChange={(event) => setFormat(event.target.value as typeof format)}>
                <option value="pdf">PDF</option>
                <option value="xlsx">Excel (.xlsx)</option>
                <option value="csv">CSV</option>
              </NativeSelect>
            </FilterField>
          </div>

          <div className="rounded-lg border bg-muted/30 p-4 text-sm">
            <p className="font-medium">Report summary</p>
            {previewLoading ? (
              <p className="text-muted-foreground mt-2">Updating preview…</p>
            ) : preview ? (
              <ul className="text-muted-foreground mt-2 grid gap-1">
                <li>Type: {reportTypeLabel ?? preview.reportTitle}</li>
                <li>Academic year: {preview.academicYearName}</li>
                <li>
                  Period:{" "}
                  {preview.fromDate === preview.toDate
                    ? preview.fromDateDisplay
                    : `${preview.fromDateDisplay} – ${preview.toDateDisplay}`}
                </li>
                <li>Filters: {preview.filterSummary}</li>
                <li>Rows in report: {preview.recordCount}</li>
                <li>Marked records (submitted): {preview.summary.markedRecords}</li>
                <li>
                  Attendance:{" "}
                  {preview.summary.attendancePercentage != null ? `${preview.summary.attendancePercentage}%` : "—"}
                </li>
                <li>Format: {format === "pdf" ? "PDF" : format === "csv" ? "CSV" : "Excel (.xlsx)"}</li>
              </ul>
            ) : (
              <p className="text-muted-foreground mt-2">
                {datesValid ? "Preview unavailable." : "Select a valid academic year and date range."}
              </p>
            )}
          </div>
        </div>

        <DialogFooter className="flex-col gap-2 sm:flex-col">
          <Button
            type="button"
            className="w-full cursor-pointer sm:max-w-xs sm:self-center"
            disabled={downloading || !datesValid || previewLoading}
            onClick={() => void runDownload()}
          >
            {downloading ? "Preparing download…" : "Download report"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function FilterField({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <Label>{label}</Label>
      {children}
    </div>
  )
}