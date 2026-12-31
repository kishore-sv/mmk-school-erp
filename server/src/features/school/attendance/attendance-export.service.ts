import ExcelJS from "exceljs"

import { getDb } from "../../../db"
import { csvWithBom } from "../../../lib/spreadsheet/csv"
import { formatExportDate } from "../../../lib/spreadsheet/dates"
import { neutralizeSpreadsheetCell } from "../../../lib/spreadsheet/csv"
import type { ResolvedSchool } from "../../../middleware/tenant-host"
import { ApiError } from "../../platform/errors"
import { insertSchoolAudit } from "../audit"

import { buildAttendanceExportFilename, reportTypeTitle } from "./attendance-export.helpers"
import {
  loadStudentAttendanceExport,
  loadTeacherAttendanceExport,
  type AttendanceExportDataset,
  type AttendanceAggregateRow,
  type AttendanceDetailRow,
} from "./attendance-export.query"
import { buildAttendanceReportPdf } from "./attendance-report-pdf"
import type {
  AttendanceExportFormat,
  StudentAttendanceExportRequest,
  TeacherAttendanceExportRequest,
} from "./attendance-export.schemas"

type Meta = { ipAddress: string | null; userAgent: string | null; correlationId: string | null }

const CONTENT_TYPES: Record<AttendanceExportFormat, string> = {
  pdf: "application/pdf",
  csv: "text/csv; charset=utf-8",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
}

function formatLabel(format: AttendanceExportFormat): string {
  if (format === "pdf") {
    return "PDF"
  }
  if (format === "csv") {
    return "CSV"
  }
  return "Excel (.xlsx)"
}

function detailHeaders(kind: "student" | "teacher"): string[] {
  if (kind === "student") {
    return [
      "Academic Year",
      "Date",
      "Class",
      "Section",
      "Student Name",
      "Admission Number",
      "Roll Number",
      "Status",
      "Remarks",
    ]
  }
  return ["Academic Year", "Date", "Teacher Name", "Employee ID", "Department", "Status", "Remarks"]
}

function detailToRow(kind: "student" | "teacher", row: AttendanceDetailRow): string[] {
  if (kind === "student") {
    return [
      row.academicYear,
      row.dateDisplay,
      row.gradeName ?? "",
      row.sectionName ?? "",
      row.studentName ?? "",
      row.admissionNumber ?? "",
      row.rollNumber ?? "",
      row.statusLabel,
      row.remarks ?? "",
    ]
  }
  return [
    row.academicYear,
    row.dateDisplay,
    row.teacherName ?? "",
    row.employeeId ?? "",
    row.departmentName ?? "",
    row.statusLabel,
    row.remarks ?? "",
  ]
}

function aggregateHeaders(kind: "student" | "teacher", firstRow: AttendanceAggregateRow | undefined): string[] {
  const groupLabel = firstRow?.monthKey ? "Month" : kind === "student" ? "Class / student" : "Teacher"
  return [
    groupLabel,
    "Class",
    "Section",
    "Applicable School Days",
    "Marked Days",
    "Full Day Present",
    "Half Day Present",
    "Late",
    "Absent",
    "Leave",
    "Attendance %",
  ]
}

function aggregateToRow(row: AttendanceAggregateRow): string[] {
  return [
    row.groupLabel,
    row.gradeName ?? "",
    row.sectionName ?? "",
    String(row.applicableSchoolDays),
    String(row.markedDays),
    String(row.fullPresent),
    String(row.halfPresent),
    String(row.late),
    String(row.absent),
    String(row.leave),
    row.attendancePercentage != null ? String(row.attendancePercentage) : "",
  ]
}

function summaryRows(dataset: AttendanceExportDataset): string[][] {
  const p = dataset.preview
  return [
    ["Report", p.reportTitle],
    ["Academic year", p.academicYearName],
    ["Period", p.fromDate === p.toDate ? p.fromDateDisplay : `${p.fromDateDisplay} – ${p.toDateDisplay}`],
    ["Filters", p.filterSummary],
    ["Applicable school days", String(p.applicableSchoolDays)],
    ["Marked records", String(p.summary.markedRecords)],
    ["Present records (present + late + half day)", String(p.summary.presentRecords)],
    ["Attendance %", p.summary.attendancePercentage != null ? String(p.summary.attendancePercentage) : ""],
  ]
}

async function buildXlsx(
  kind: "student" | "teacher",
  dataset: AttendanceExportDataset,
): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook()
  const summary = workbook.addWorksheet("Summary")
  summary.addRow(["School attendance export"])
  for (const row of summaryRows(dataset)) {
    summary.addRow(row)
  }
  summary.getColumn(1).width = 34
  summary.getColumn(2).width = 48

  const dataSheetName = dataset.isDetailReport ? "Attendance" : "Summary data"
  const sheet = workbook.addWorksheet(dataSheetName)
  const headers = dataset.isDetailReport
    ? detailHeaders(kind)
    : aggregateHeaders(kind, dataset.aggregateRows?.[0])
  sheet.addRow(headers)
  const headerRow = sheet.getRow(1)
  headerRow.font = { bold: true }
  sheet.views = [{ state: "frozen", ySplit: 1 }]
  sheet.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: headers.length } }

  const data = dataset.isDetailReport ? dataset.detailRows ?? [] : dataset.aggregateRows ?? []
  for (const item of data) {
    const rowValues = dataset.isDetailReport
      ? detailToRow(kind, item as AttendanceDetailRow)
      : aggregateToRow(item as AttendanceAggregateRow)
    const excelRow = sheet.addRow(rowValues.map((c) => neutralizeSpreadsheetCell(c)))
    if (dataset.isDetailReport) {
      const iso = (item as AttendanceDetailRow).date
      if (iso) {
        const [y, m, d] = iso.split("-").map(Number)
        excelRow.getCell(2).value = new Date(Date.UTC(y!, m! - 1, d!))
        excelRow.getCell(2).numFmt = "dd/mm/yyyy"
      }
    }
  }
  headers.forEach((_h, i) => {
    sheet.getColumn(i + 1).width = 18
  })

  const buffer = await workbook.xlsx.writeBuffer()
  return Buffer.from(buffer)
}

function buildCsv(kind: "student" | "teacher", dataset: AttendanceExportDataset): Buffer {
  const rows: string[][] = []
  rows.push(["— Summary —"])
  rows.push(...summaryRows(dataset))
  rows.push([])
  if (dataset.isDetailReport) {
    rows.push(detailHeaders(kind))
    for (const row of dataset.detailRows ?? []) {
      rows.push(detailToRow(kind, row))
    }
  } else {
    rows.push(aggregateHeaders(kind, dataset.aggregateRows?.[0]))
    for (const row of dataset.aggregateRows ?? []) {
      rows.push(aggregateToRow(row))
    }
  }
  return csvWithBom(rows)
}

async function buildFile(
  kind: "student" | "teacher",
  format: AttendanceExportFormat,
  dataset: AttendanceExportDataset,
  school: ResolvedSchool,
): Promise<{ buffer: Buffer; contentType: string }> {
  if (format === "pdf") {
    const bytes = await buildAttendanceReportPdf({
      school,
      kind,
      preview: dataset.preview,
      detailRows: dataset.detailRows,
      aggregateRows: dataset.aggregateRows,
    })
    return { buffer: Buffer.from(bytes), contentType: CONTENT_TYPES.pdf }
  }
  if (format === "csv") {
    return { buffer: buildCsv(kind, dataset), contentType: CONTENT_TYPES.csv }
  }
  return { buffer: await buildXlsx(kind, dataset), contentType: CONTENT_TYPES.xlsx }
}

export async function previewStudentAttendanceExport(school: ResolvedSchool, body: StudentAttendanceExportRequest) {
  const title = reportTypeTitle("student", body.reportType)
  const dataset = await loadStudentAttendanceExport(school, body, title, formatLabel(body.format))
  return {
    preview: { ...dataset.preview, formatLabel: formatLabel(body.format) },
  }
}

export async function previewTeacherAttendanceExport(school: ResolvedSchool, body: TeacherAttendanceExportRequest) {
  const title = reportTypeTitle("teacher", body.reportType)
  const dataset = await loadTeacherAttendanceExport(school, body, title, formatLabel(body.format))
  return {
    preview: { ...dataset.preview, formatLabel: formatLabel(body.format) },
  }
}

export async function exportStudentAttendance(
  school: ResolvedSchool,
  actorId: string,
  body: StudentAttendanceExportRequest,
  meta: Meta,
) {
  const title = reportTypeTitle("student", body.reportType)
  const dataset = await loadStudentAttendanceExport(school, body, title, formatLabel(body.format))
  if (dataset.preview.recordCount === 0 && dataset.preview.summary.markedRecords === 0) {
    throw new ApiError(404, "NOT_FOUND", "No submitted attendance records match the selected filters.")
  }
  const file = await buildFile("student", body.format, dataset, school)
  const filename = buildAttendanceExportFilename({
    kind: "student",
    fromDate: body.fromDate,
    toDate: body.toDate,
    format: body.format,
    suffix: body.sectionId ? "section" : body.gradeId ? "class" : undefined,
  })
  await insertSchoolAudit(getDb(), {
    schoolId: school.id,
    actorAdminId: actorId,
    action: "attendance.student_export",
    entityType: "attendance_export",
    entityId: school.id,
    afterData: {
      reportType: body.reportType,
      format: body.format,
      fromDate: body.fromDate,
      toDate: body.toDate,
      recordCount: dataset.preview.recordCount,
    },
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
    correlationId: meta.correlationId,
  })
  return { ...file, filename }
}

export async function exportTeacherAttendance(
  school: ResolvedSchool,
  actorId: string,
  body: TeacherAttendanceExportRequest,
  meta: Meta,
) {
  const title = reportTypeTitle("teacher", body.reportType)
  const dataset = await loadTeacherAttendanceExport(school, body, title, formatLabel(body.format))
  if (dataset.preview.recordCount === 0 && dataset.preview.summary.markedRecords === 0) {
    throw new ApiError(404, "NOT_FOUND", "No submitted attendance records match the selected filters.")
  }
  const file = await buildFile("teacher", body.format, dataset, school)
  const filename = buildAttendanceExportFilename({
    kind: "teacher",
    fromDate: body.fromDate,
    toDate: body.toDate,
    format: body.format,
    suffix: body.staffProfileId ? "teacher" : body.departmentId ? "department" : undefined,
  })
  await insertSchoolAudit(getDb(), {
    schoolId: school.id,
    actorAdminId: actorId,
    action: "attendance.teacher_export",
    entityType: "attendance_export",
    entityId: school.id,
    afterData: {
      reportType: body.reportType,
      format: body.format,
      fromDate: body.fromDate,
      toDate: body.toDate,
      recordCount: dataset.preview.recordCount,
    },
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
    correlationId: meta.correlationId,
  })
  return { ...file, filename }
}