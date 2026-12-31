import { PDFDocument, StandardFonts, rgb, type PDFImage, type PDFFont, type PDFPage } from "pdf-lib"

import { formatExportDate } from "../../../lib/spreadsheet/dates"
import { todayInSchoolTimezone } from "../../../lib/school-dates"
import { getDb } from "../../../db"
import { schools } from "../../../db/schema"
import { eq } from "drizzle-orm"
import type { ResolvedSchool } from "../../../middleware/tenant-host"
import { downloadObjectBytes, type SchoolPdfBranding } from "../examination/examination-pdf.service"

import type { AttendanceAggregateRow, AttendanceDetailRow, AttendanceExportPreview } from "./attendance-export.query"

const PAGE_WIDTH = 595.28
const PAGE_HEIGHT = 841.89
const MARGIN = 40
const FOOTER_Y = 28

function pdfSafe(text: string): string {
  return text.replace(/[^\x20-\x7E]/g, "?")
}

function wrapPdfText(text: string, font: PDFFont, size: number, maxWidth: number): string[] {
  const words = pdfSafe(text).split(" ").filter(Boolean)
  if (words.length === 0) {
    return [""]
  }
  const lines: string[] = []
  let line = words[0]!
  for (let i = 1; i < words.length; i++) {
    const next = `${line} ${words[i]}`
    if (font.widthOfTextAtSize(next, size) <= maxWidth) {
      line = next
    } else {
      lines.push(line)
      line = words[i]!
    }
  }
  lines.push(line)
  return lines
}

async function schoolBranding(school: ResolvedSchool): Promise<SchoolPdfBranding> {
  const [row] = await getDb().select().from(schools).where(eq(schools.id, school.id)).limit(1)
  return {
    name: row?.name ?? "School",
    addressLine1: row?.addressLine1 ?? null,
    addressLine2: row?.addressLine2 ?? null,
    city: row?.city ?? null,
    state: row?.state ?? null,
    postalCode: row?.postalCode ?? null,
    phone: row?.phone ?? null,
    email: row?.email ?? null,
    logoBytes: row ? await downloadObjectBytes(row.logoStorageKey) : null,
    principalSignatureBytes: null,
    schoolSealBytes: null,
  }
}

type TableColumn = { label: string; width: number; align: "left" | "center" }

function drawMetaBlock(
  page: PDFPage,
  fonts: { regular: PDFFont; bold: PDFFont },
  preview: AttendanceExportPreview,
  yStart: number,
): number {
  let y = yStart
  const lines = [
    `Academic year: ${preview.academicYearName}`,
    preview.fromDate === preview.toDate
      ? `Date: ${preview.fromDateDisplay}`
      : `Period: ${preview.fromDateDisplay} to ${preview.toDateDisplay}`,
    `Filters: ${preview.filterSummary}`,
    `Applicable school days: ${preview.applicableSchoolDays}`,
    `Marked records: ${preview.summary.markedRecords}`,
    preview.summary.attendancePercentage != null
      ? `Attendance: ${preview.summary.attendancePercentage}% (present + late + half day ÷ marked)`
      : "Attendance: —",
    `Generated: ${formatExportDate(todayInSchoolTimezone())}`,
  ]
  for (const line of lines) {
    page.drawText(pdfSafe(line), { x: MARGIN, y: y - 11, size: 9, font: fonts.regular, color: rgb(0.2, 0.2, 0.2) })
    y -= 13
  }
  return y - 6
}

export async function buildAttendanceReportPdf(input: {
  school: ResolvedSchool
  preview: AttendanceExportPreview
  kind: "student" | "teacher"
  detailRows: AttendanceDetailRow[] | null
  aggregateRows: AttendanceAggregateRow[] | null
}): Promise<Uint8Array> {
  const branding = await schoolBranding(input.school)
  const pdf = await PDFDocument.create()
  const regular = await pdf.embedFont(StandardFonts.Helvetica)
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold)
  const fonts = { regular, bold }

  let embeddedLogo: PDFImage | null = null
  if (branding.logoBytes) {
    try {
      embeddedLogo =
        branding.logoBytes[0] === 0x89 && branding.logoBytes[1] === 0x50
          ? await pdf.embedPng(branding.logoBytes)
          : await pdf.embedJpg(branding.logoBytes)
    } catch {
      embeddedLogo = null
    }
  }

  let page = pdf.addPage([PAGE_WIDTH, PAGE_HEIGHT])
  let y = PAGE_HEIGHT - MARGIN

  if (embeddedLogo) {
    const logoW = 52
    const scale = logoW / embeddedLogo.width
    const logoH = embeddedLogo.height * scale
    page.drawImage(embeddedLogo, { x: MARGIN, y: y - logoH, width: logoW, height: logoH })
    page.drawText(pdfSafe(branding.name), { x: MARGIN + 62, y: y - 16, size: 14, font: bold, color: rgb(0.1, 0.1, 0.1) })
    y -= logoH + 10
  } else {
    page.drawText(pdfSafe(branding.name), { x: MARGIN, y: y - 16, size: 14, font: bold, color: rgb(0.1, 0.1, 0.1) })
    y -= 28
  }

  page.drawText(pdfSafe(input.preview.reportTitle), { x: MARGIN, y: y - 14, size: 12, font: bold, color: rgb(0.05, 0.05, 0.05) })
  y -= 28
  y = drawMetaBlock(page, fonts, input.preview, y)

  const contentWidth = PAGE_WIDTH - MARGIN * 2
  const isStudent = input.kind === "student"

  const detailColumns: TableColumn[] = isStudent
    ? [
        { label: "Date", width: 58, align: "center" },
        { label: "Class", width: 52, align: "left" },
        { label: "Section", width: 52, align: "left" },
        { label: "Student", width: 110, align: "left" },
        { label: "Adm. No.", width: 58, align: "left" },
        { label: "Roll", width: 36, align: "center" },
        { label: "Status", width: contentWidth - 366, align: "left" },
      ]
    : [
        { label: "Date", width: 62, align: "center" },
        { label: "Teacher", width: 120, align: "left" },
        { label: "Employee ID", width: 72, align: "left" },
        { label: "Department", width: 80, align: "left" },
        { label: "Status", width: contentWidth - 334, align: "left" },
      ]

  const aggregateColumns: TableColumn[] = [
    { label: input.aggregateRows?.[0]?.monthKey ? "Month" : isStudent ? "Class / student" : "Teacher", width: 140, align: "left" },
    { label: "School days", width: 56, align: "center" },
    { label: "Marked days", width: 58, align: "center" },
    { label: "Full present", width: 52, align: "center" },
    { label: "Half day", width: 44, align: "center" },
    { label: "Late", width: 36, align: "center" },
    { label: "Absent", width: 44, align: "center" },
    { label: "Leave", width: 40, align: "center" },
    { label: "Attendance %", width: contentWidth - 470, align: "center" },
  ]

  const columns = input.detailRows ? detailColumns : aggregateColumns
  const dataRows =
    input.detailRows?.map((row) =>
      isStudent
        ? [
            row.dateDisplay,
            row.gradeName ?? "",
            row.sectionName ?? "",
            row.studentName ?? "",
            row.admissionNumber ?? "",
            row.rollNumber ?? "",
            row.statusLabel,
          ]
        : [
            row.dateDisplay,
            row.teacherName ?? "",
            row.employeeId ?? "",
            row.departmentName ?? "",
            row.statusLabel,
          ],
    ) ??
    input.aggregateRows?.map((row) => [
      row.groupLabel,
      String(row.applicableSchoolDays),
      String(row.markedDays),
      String(row.fullPresent),
      String(row.halfPresent),
      String(row.late),
      String(row.absent),
      String(row.leave),
      row.attendancePercentage != null ? `${row.attendancePercentage}%` : "—",
    ]) ??
    []

  const drawFooter = (target: PDFPage, pageNumber: number, total: number) => {
    target.drawText(pdfSafe(`Page ${pageNumber} of ${total}`), {
      x: PAGE_WIDTH / 2 - 36,
      y: FOOTER_Y,
      size: 8,
      font: regular,
      color: rgb(0.4, 0.4, 0.4),
    })
  }

  const drawHeader = (target: PDFPage) => {
    let x = MARGIN
    const headerH = 22
    target.drawRectangle({
      x: MARGIN,
      y: y - headerH,
      width: contentWidth,
      height: headerH,
      color: rgb(0.94, 0.94, 0.94),
      borderColor: rgb(0.2, 0.2, 0.2),
      borderWidth: 0.5,
    })
    for (const column of columns) {
      target.drawText(pdfSafe(column.label), {
        x: column.align === "center" ? x + (column.width - bold.widthOfTextAtSize(column.label, 8)) / 2 : x + 3,
        y: y - 15,
        size: 8,
        font: bold,
        color: rgb(0.1, 0.1, 0.1),
      })
      x += column.width
    }
    y -= headerH
  }

  const ensureSpace = (rowHeight: number, repeatHeader: boolean) => {
    if (y - rowHeight >= MARGIN + 20) {
      return
    }
    page = pdf.addPage([PAGE_WIDTH, PAGE_HEIGHT])
    y = PAGE_HEIGHT - MARGIN
    page.drawText(pdfSafe(input.preview.reportTitle), { x: MARGIN, y: y - 14, size: 11, font: bold, color: rgb(0.1, 0.1, 0.1) })
    y -= 26
    if (repeatHeader) {
      drawHeader(page)
    }
  }

  drawHeader(page)

  if (dataRows.length === 0) {
    page.drawText(pdfSafe("No submitted attendance records match the selected filters."), {
      x: MARGIN,
      y: y - 14,
      size: 10,
      font: regular,
      color: rgb(0.35, 0.35, 0.35),
    })
    y -= 24
  }

  for (const values of dataRows) {
    const wrapped = values.map((value, index) => wrapPdfText(value, regular, 8, columns[index]!.width - 6))
    const rowH = Math.max(16, Math.max(...wrapped.map((lines) => lines.length)) * 10 + 6)
    ensureSpace(rowH, true)

    let x = MARGIN
    page.drawRectangle({
      x: MARGIN,
      y: y - rowH,
      width: contentWidth,
      height: rowH,
      borderColor: rgb(0.75, 0.75, 0.75),
      borderWidth: 0.4,
    })
    for (let ci = 0; ci < columns.length; ci++) {
      const lines = wrapped[ci] ?? [""]
      let textY = y - 11
      for (const line of lines) {
        const col = columns[ci]!
        const textX = col.align === "center" ? x + (col.width - regular.widthOfTextAtSize(line, 8)) / 2 : x + 3
        page.drawText(line, { x: textX, y: textY, size: 8, font: regular, color: rgb(0.15, 0.15, 0.15) })
        textY -= 10
      }
      x += columns[ci]!.width
    }
    y -= rowH
  }

  const pages = pdf.getPages()
  const total = pages.length
  pages.forEach((p, index) => drawFooter(p, index + 1, total))

  return pdf.save()
}