import { PDFDocument, StandardFonts, rgb, type PDFImage, type PDFFont, type PDFPage } from "pdf-lib"

import { env } from "../../../config"
import { formatTime12h } from "../../../lib/format-time-12h"
import { createStorageProvider } from "../../../storage"

import { compareTimetableSchedule } from "./timetable-validation"

export type ExaminationPdfSettings = {
  showLogo: boolean
  showStudentPhoto: boolean
  showAddress: boolean
  showContactDetails: boolean
  showSignatureArea: boolean
  showSealArea: boolean
  showSubjectCode: boolean
  showExaminationInstructions: boolean
  /** When set, overrides timetable general instructions and system defaults on hall tickets. */
  hallTicketInstructions: string[] | null
}

export type SchoolPdfBranding = {
  name: string
  addressLine1: string | null
  addressLine2: string | null
  city: string | null
  state: string | null
  postalCode: string | null
  phone: string | null
  email: string | null
  logoBytes: Uint8Array | null
  principalSignatureBytes: Uint8Array | null
  schoolSealBytes: Uint8Array | null
}

export type TimetablePdfRow = {
  subjectName: string
  examDate: string
  examStartTime: string
  examEndTime: string
  durationLabel: string | null
  roomName: string | null
  subjectCode?: string | null
  classification?: string | null
}

export type HallTicketPdfStudent = {
  displayName: string
  admissionNumber: string | null
  rollNumber: string
  gradeName: string
  sectionName: string
  academicYearName: string
  photoBytes: Uint8Array | null
}

export type HallTicketPdfContext = {
  examinationName: string
  generalInstructions: string | null
  rows: TimetablePdfRow[]
  generatedAt: Date
}

const PAGE_WIDTH = 595.28
const PAGE_HEIGHT = 841.89
const MARGIN = 40

async function loadImage(pdf: PDFDocument, bytes: Uint8Array): Promise<PDFImage | null> {
  try {
    if (bytes[0] === 0x89 && bytes[1] === 0x50) {
      return pdf.embedPng(bytes)
    }
    return pdf.embedJpg(bytes)
  } catch {
    return null
  }
}

export async function downloadObjectBytes(objectKey: string | null): Promise<Uint8Array | null> {
  if (!objectKey) {
    return null
  }
  if (/^https?:\/\//i.test(objectKey)) {
    const response = await fetch(objectKey)
    if (!response.ok) {
      return null
    }
    return new Uint8Array(await response.arrayBuffer())
  }
  const storage = createStorageProvider(env)
  const exists = await storage.objectExists({ bucket: env.STORAGE_BUCKET, key: objectKey })
  if (!exists) {
    return null
  }
  return storage.downloadObject({ bucket: env.STORAGE_BUCKET, key: objectKey })
}

function formatAddress(branding: SchoolPdfBranding): string {
  return [
    branding.addressLine1,
    branding.addressLine2,
    [branding.city, branding.state, branding.postalCode].filter(Boolean).join(", "),
  ]
    .filter(Boolean)
    .join("\n")
}

function formatContact(branding: SchoolPdfBranding): string {
  return [branding.phone ? `Phone: ${branding.phone}` : null, branding.email ? `Email: ${branding.email}` : null]
    .filter(Boolean)
    .join(" · ")
}

async function drawSchoolHeader(
  page: PDFPage,
  branding: SchoolPdfBranding,
  settings: ExaminationPdfSettings,
  title: string,
  fonts: { regular: PDFFont; bold: PDFFont },
  embeddedLogo: PDFImage | null,
  yStart: number,
): Promise<number> {
  let y = yStart
  const { width } = page.getSize()
  if (settings.showLogo && embeddedLogo) {
    const logoW = 56
    const scale = logoW / embeddedLogo.width
    const logoH = embeddedLogo.height * scale
    page.drawImage(embeddedLogo, { x: MARGIN, y: y - logoH, width: logoW, height: logoH })
  }

  const textX = settings.showLogo && embeddedLogo ? MARGIN + 68 : MARGIN
  page.drawText(branding.name, { x: textX, y: y - 14, size: 14, font: fonts.bold, color: rgb(0.1, 0.1, 0.1) })
  y -= 28

  if (settings.showAddress) {
    const address = formatAddress(branding)
    if (address) {
      for (const line of address.split("\n")) {
        page.drawText(line, { x: textX, y: y - 12, size: 9, font: fonts.regular, color: rgb(0.25, 0.25, 0.25) })
        y -= 12
      }
    }
  }
  if (settings.showContactDetails) {
    const contact = formatContact(branding)
    if (contact) {
      page.drawText(contact, { x: textX, y: y - 12, size: 9, font: fonts.regular, color: rgb(0.25, 0.25, 0.25) })
      y -= 12
    }
  }

  y -= 8
  page.drawLine({
    start: { x: MARGIN, y },
    end: { x: width - MARGIN, y },
    thickness: 1,
    color: rgb(0.75, 0.75, 0.75),
  })
  y -= 20
  page.drawText(title, {
    x: MARGIN,
    y: y - 14,
    size: 13,
    font: fonts.bold,
    color: rgb(0.05, 0.05, 0.05),
  })
  return y - 28
}

export async function buildTimetablePdf(input: {
  branding: SchoolPdfBranding
  settings: ExaminationPdfSettings
  examinationName: string
  academicYearName: string
  gradeName: string
  sectionName: string
  generalInstructions: string | null
  rows: TimetablePdfRow[]
}): Promise<Uint8Array> {
  const pdf = await PDFDocument.create()
  const page = pdf.addPage([PAGE_WIDTH, PAGE_HEIGHT])
  const regular = await pdf.embedFont(StandardFonts.Helvetica)
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold)
  const logo = input.settings.showLogo && input.branding.logoBytes ? await loadImage(pdf, input.branding.logoBytes) : null

  let y = PAGE_HEIGHT - MARGIN
  y = await drawSchoolHeader(page, input.branding, input.settings, "EXAMINATION TIMETABLE", { regular, bold }, logo, y)

  page.drawText(`${input.examinationName} · ${input.academicYearName}`, {
    x: MARGIN,
    y: y - 12,
    size: 10,
    font: bold,
    color: rgb(0.15, 0.15, 0.15),
  })
  y -= 22
  page.drawText(`Class ${input.gradeName} · Section ${input.sectionName}`, {
    x: MARGIN,
    y: y - 12,
    size: 10,
    font: regular,
    color: rgb(0.2, 0.2, 0.2),
  })
  y -= 28

  const columns = [
    { label: "Date", width: 72 },
    { label: "Subject", width: 130 },
    { label: "Start", width: 64 },
    { label: "End", width: 64 },
    { label: "Duration", width: 56 },
    { label: "Room", width: 90 },
  ]
  let x = MARGIN
  for (const column of columns) {
    page.drawText(column.label, { x, y: y - 10, size: 9, font: bold, color: rgb(0.2, 0.2, 0.2) })
    x += column.width
  }
  y -= 16
  page.drawLine({ start: { x: MARGIN, y }, end: { x: PAGE_WIDTH - MARGIN, y }, thickness: 0.5, color: rgb(0.8, 0.8, 0.8) })
  y -= 14

  const sorted = [...input.rows].sort(compareTimetableSchedule)

  for (const row of sorted) {
    if (y < MARGIN + 80) {
      break
    }
    x = MARGIN
    const values = [
      row.examDate,
      row.subjectName,
      formatHallTicketTime(row.examStartTime),
      formatHallTicketTime(row.examEndTime),
      row.durationLabel ?? "-",
      row.roomName ?? "-",
    ]
    for (let i = 0; i < columns.length; i += 1) {
      const text = values[i]!.length > 28 ? `${values[i]!.slice(0, 27)}…` : values[i]!
      page.drawText(text, { x, y: y - 10, size: 9, font: regular, color: rgb(0.15, 0.15, 0.15) })
      x += columns[i]!.width
    }
    y -= 16
  }

  if (input.settings.showExaminationInstructions && input.generalInstructions?.trim()) {
    y -= 10
    page.drawText("Instructions", { x: MARGIN, y: y - 12, size: 10, font: bold, color: rgb(0.15, 0.15, 0.15) })
    y -= 18
    for (const line of input.generalInstructions.trim().split(/\n+/).slice(0, 12)) {
      page.drawText(line.slice(0, 100), { x: MARGIN, y: y - 10, size: 9, font: regular, color: rgb(0.2, 0.2, 0.2) })
      y -= 12
    }
  }

  return pdf.save()
}

const HALL_TICKET_MARGIN = 28
const HALL_TICKET_INNER = 40
const HALL_TICKET_FOOTER = 36
export const DEFAULT_HALL_TICKET_INSTRUCTIONS = [
  "Students must carry a printed copy of this hall ticket on every examination day.",
  "Students must enter the examination hall at least 15 minutes before the examination starts.",
  "Students arriving more than 15 minutes after the start will not be permitted to write the examination.",
  "Upon entering the hall, students must occupy the allotted seat. Changing the seat is not allowed.",
  "Students must read the instructions on the answer booklet and fill in the required details before the examination starts.",
  "Students must use only blue or black pens unless the school allows otherwise.",
  "Students are strictly prohibited from carrying books, notes, mobile phones, smart watches, or any unauthorized electronic devices into the examination hall.",
  "Any act of examination malpractice will attract disciplinary action.",
  "This hall ticket must be presented at each examination.",
]

function pdfSafe(text: string): string {
  return text.replace(/[^\x09\x0A\x0D\x20-\x7E]/g, " ").replace(/\s+/g, " ").trim()
}

function wrapPdfText(text: string, font: PDFFont, size: number, maxWidth: number): string[] {
  const words = pdfSafe(text).split(" ").filter(Boolean)
  if (words.length === 0) {
    return [""]
  }
  const lines: string[] = []
  let current = ""
  for (const word of words) {
    const next = current ? `${current} ${word}` : word
    if (font.widthOfTextAtSize(next, size) <= maxWidth) {
      current = next
      continue
    }
    if (current) {
      lines.push(current)
    }
    if (font.widthOfTextAtSize(word, size) <= maxWidth) {
      current = word
      continue
    }
    let chunk = ""
    for (const char of word) {
      const trial = chunk + char
      if (font.widthOfTextAtSize(trial, size) <= maxWidth) {
        chunk = trial
      } else {
        if (chunk) {
          lines.push(chunk)
        }
        chunk = char
      }
    }
    current = chunk
  }
  if (current) {
    lines.push(current)
  }
  return lines
}

function formatHallTicketDate(value: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value)
  if (!match) {
    return value
  }
  return `${match[3]}/${match[2]}/${match[1]}`
}

function formatHallTicketTime(value: string): string {
  return formatTime12h(value) || value
}

function formatClassification(value: string | null | undefined): string {
  if (!value) {
    return "-"
  }
  return value.charAt(0).toUpperCase() + value.slice(1)
}

function hallTicketInstructionLines(generalInstructions: string | null): string[] {
  const custom = generalInstructions?.trim()
  if (!custom) {
    return DEFAULT_HALL_TICKET_INSTRUCTIONS.map((line, index) => `${index + 1}. ${line}`)
  }
  return custom
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean)
}

function numberInstructionLine(line: string, index: number): string {
  const trimmed = line.trim()
  if (!trimmed) {
    return ""
  }
  return /^\d+\.\s/.test(trimmed) ? trimmed : `${index + 1}. ${trimmed}`
}

export function resolveHallTicketInstructionLines(
  settings: ExaminationPdfSettings,
  timetableGeneralInstructions: string | null,
): string[] {
  if (settings.hallTicketInstructions !== null) {
    return settings.hallTicketInstructions
      .map((line) => line.trim())
      .filter(Boolean)
      .map(numberInstructionLine)
  }
  return hallTicketInstructionLines(timetableGeneralInstructions)
}

function drawHallTicketBorder(page: PDFPage) {
  page.drawRectangle({
    x: HALL_TICKET_MARGIN,
    y: HALL_TICKET_MARGIN,
    width: PAGE_WIDTH - HALL_TICKET_MARGIN * 2,
    height: PAGE_HEIGHT - HALL_TICKET_MARGIN * 2,
    borderColor: rgb(0.15, 0.15, 0.15),
    borderWidth: 1,
  })
}

function drawCentered(
  page: PDFPage,
  text: string,
  y: number,
  size: number,
  font: PDFFont,
  color = rgb(0.08, 0.08, 0.08),
) {
  const safe = pdfSafe(text)
  const width = font.widthOfTextAtSize(safe, size)
  page.drawText(safe, { x: (PAGE_WIDTH - width) / 2, y, size, font, color })
}

export async function buildHallTicketPdf(input: {
  branding: SchoolPdfBranding
  settings: ExaminationPdfSettings
  student: HallTicketPdfStudent
  context: HallTicketPdfContext
}): Promise<Uint8Array> {
  const pdf = await PDFDocument.create()
  const regular = await pdf.embedFont(StandardFonts.TimesRoman)
  const bold = await pdf.embedFont(StandardFonts.TimesRomanBold)
  const logo =
    input.settings.showLogo && input.branding.logoBytes ? await loadImage(pdf, input.branding.logoBytes) : null
  const photo =
    input.settings.showStudentPhoto && input.student.photoBytes
      ? await loadImage(pdf, input.student.photoBytes)
      : null
  const principalSignature =
    input.settings.showSignatureArea && input.branding.principalSignatureBytes
      ? await loadImage(pdf, input.branding.principalSignatureBytes)
      : null
  const schoolSeal =
    input.settings.showSealArea && input.branding.schoolSealBytes
      ? await loadImage(pdf, input.branding.schoolSealBytes)
      : null

  const pages: PDFPage[] = []
  const addPage = () => {
    const page = pdf.addPage([PAGE_WIDTH, PAGE_HEIGHT])
    drawHallTicketBorder(page)
    pages.push(page)
    return page
  }

  let page = addPage()
  let y = PAGE_HEIGHT - HALL_TICKET_INNER

  const contentLeft = HALL_TICKET_INNER
  const contentRight = PAGE_WIDTH - HALL_TICKET_INNER
  const contentWidth = contentRight - contentLeft

  const photoW = 68
  const photoH = 82
  if (photo) {
    const scale = Math.min(photoW / photo.width, photoH / photo.height)
    const drawW = photo.width * scale
    const drawH = photo.height * scale
    const photoX = contentRight - photoW + (photoW - drawW) / 2
    const photoY = y - photoH + (photoH - drawH) / 2
    page.drawImage(photo, { x: photoX, y: photoY, width: drawW, height: drawH })
    page.drawRectangle({
      x: contentRight - photoW,
      y: y - photoH,
      width: photoW,
      height: photoH,
      borderColor: rgb(0.25, 0.25, 0.25),
      borderWidth: 0.8,
    })
  }

  let headerX = contentLeft
  if (logo) {
    const logoW = 48
    const scale = logoW / logo.width
    const logoH = Math.min(logo.height * scale, 48)
    page.drawImage(logo, { x: contentLeft, y: y - logoH, width: logoW, height: logoH })
    headerX = contentLeft + logoW + 10
  }

  const headerMaxWidth = contentRight - headerX - (photo ? photoW + 12 : 0)
  const schoolNameLines = wrapPdfText(input.branding.name.toUpperCase(), bold, 16, headerMaxWidth)
  for (const line of schoolNameLines) {
    page.drawText(line, { x: headerX, y: y - 16, size: 16, font: bold, color: rgb(0.08, 0.18, 0.42) })
    y -= 18
  }

  if (input.settings.showAddress) {
    const address = formatAddress(input.branding).replace(/\n/g, ", ")
    if (address) {
      for (const line of wrapPdfText(address, regular, 8.5, headerMaxWidth)) {
        page.drawText(line, { x: headerX, y: y - 10, size: 8.5, font: regular, color: rgb(0.2, 0.2, 0.2) })
        y -= 11
      }
    }
  }
  if (input.settings.showContactDetails) {
    const contact = formatContact(input.branding)
    if (contact) {
      for (const line of wrapPdfText(contact, regular, 8.5, headerMaxWidth)) {
        page.drawText(line, { x: headerX, y: y - 10, size: 8.5, font: regular, color: rgb(0.2, 0.2, 0.2) })
        y -= 11
      }
    }
  }

  y = Math.min(y, PAGE_HEIGHT - HALL_TICKET_INNER - (photo ? photoH : 48)) - 16
  drawCentered(page, `${input.context.examinationName}  ·  ${input.student.academicYearName}`, y, 11, bold)
  y -= 16
  drawCentered(page, "HALL TICKET", y, 13, bold)
  y -= 18

  const detailRows: Array<[string, string]> = [
    ["Class", `${input.student.gradeName} - ${input.student.sectionName}`],
    ["Academic Year", input.student.academicYearName],
    ["Student's Name", input.student.displayName.toUpperCase()],
    ["Roll No.", input.student.rollNumber],
  ]
  if (input.student.admissionNumber) {
    detailRows.push(["Admission No.", input.student.admissionNumber])
  }

  for (const [label, value] of detailRows) {
    page.drawText(pdfSafe(label), { x: contentLeft, y: y - 11, size: 10, font: bold, color: rgb(0.1, 0.1, 0.1) })
    page.drawText(":", { x: contentLeft + 108, y: y - 11, size: 10, font: bold, color: rgb(0.1, 0.1, 0.1) })
    const valueLines = wrapPdfText(value, bold, 10, contentWidth - 124)
    for (const [index, line] of valueLines.entries()) {
      page.drawText(line, {
        x: contentLeft + 120,
        y: y - 11,
        size: 10,
        font: bold,
        color: rgb(0.08, 0.08, 0.08),
      })
      if (index < valueLines.length - 1) {
        y -= 13
      }
    }
    y -= 15
  }

  y -= 6
  drawCentered(page, "SUBJECTS / PAPERS APPEARING", y, 10, bold)
  y -= 12

  const showRoomColumn = input.context.rows.some((row) => Boolean(row.roomName?.trim()))
  const showSubjectCodeColumn = Boolean(input.settings.showSubjectCode)
  const subjectCodeWidth = showSubjectCodeColumn ? 68 : 0
  const subjectNameWidth = showRoomColumn
    ? showSubjectCodeColumn
      ? 150
      : 218
    : showSubjectCodeColumn
      ? 198
      : 266
  const columns = [
    { key: "sl", label: "Sl. No.", width: 36, align: "center" as const },
    ...(showSubjectCodeColumn
      ? [{ key: "code", label: "Subject Code", width: subjectCodeWidth, align: "center" as const }]
      : []),
    { key: "name", label: "Subject Name", width: subjectNameWidth, align: "left" as const },
    { key: "type", label: "Type", width: 52, align: "center" as const },
    {
      key: "when",
      label: "Date and Time",
      width: showRoomColumn ? 148 : contentWidth - 36 - subjectCodeWidth - subjectNameWidth - 52,
      align: "center" as const,
    },
    ...(showRoomColumn
      ? [
          {
            key: "room",
            label: "Room",
            width: contentWidth - 36 - subjectCodeWidth - subjectNameWidth - 52 - 148,
            align: "center" as const,
          },
        ]
      : []),
  ]

  const drawTableHeader = () => {
    const headerH = 28
    let x = contentLeft
    page.drawRectangle({
      x: contentLeft,
      y: y - headerH,
      width: contentWidth,
      height: headerH,
      color: rgb(0.94, 0.94, 0.94),
      borderColor: rgb(0.2, 0.2, 0.2),
      borderWidth: 0.6,
    })
    for (const column of columns) {
      const lines = wrapPdfText(column.label, bold, 8, column.width - 6)
      const blockH = lines.length * 9
      let textY = y - (headerH - blockH) / 2 - 8
      for (const line of lines) {
        const textW = bold.widthOfTextAtSize(line, 8)
        const textX = column.align === "center" ? x + (column.width - textW) / 2 : x + 4
        page.drawText(line, { x: textX, y: textY, size: 8, font: bold, color: rgb(0.1, 0.1, 0.1) })
        textY -= 9
      }
      x += column.width
      if (x < contentRight - 0.5) {
        page.drawLine({
          start: { x, y },
          end: { x, y: y - headerH },
          thickness: 0.5,
          color: rgb(0.25, 0.25, 0.25),
        })
      }
    }
    y -= headerH
  }

  const ensureSpace = (needed: number, repeatTableHeader = false) => {
    if (y - needed >= HALL_TICKET_MARGIN + HALL_TICKET_FOOTER) {
      return
    }
    page = addPage()
    y = PAGE_HEIGHT - HALL_TICKET_INNER
    drawCentered(page, "HALL TICKET", y - 12, 12, bold)
    y -= 20
    page.drawText(pdfSafe(`${input.student.displayName}  ·  Roll No. ${input.student.rollNumber}`), {
      x: contentLeft,
      y: y - 10,
      size: 9,
      font: regular,
      color: rgb(0.15, 0.15, 0.15),
    })
    y -= 20
    if (repeatTableHeader) {
      drawTableHeader()
    }
  }

  drawTableHeader()

  const sorted = [...input.context.rows].sort(compareTimetableSchedule)

  sorted.forEach((row, index) => {
    const values = [
      String(index + 1),
      ...(showSubjectCodeColumn ? [row.subjectCode?.trim() || "-"] : []),
      row.subjectName,
      formatClassification(row.classification),
      `${formatHallTicketDate(row.examDate)}\n${formatHallTicketTime(row.examStartTime)} - ${formatHallTicketTime(row.examEndTime)}`,
      ...(showRoomColumn ? [row.roomName?.trim() || "-"] : []),
    ]
    const wrapped = values.map((value, columnIndex) =>
      value.includes("\n")
        ? value.split("\n").flatMap((part) => wrapPdfText(part, regular, 8, columns[columnIndex]!.width - 6))
        : wrapPdfText(value, regular, 8, columns[columnIndex]!.width - 6),
    )
    const rowH = Math.max(18, Math.max(...wrapped.map((lines) => lines.length)) * 10 + 8)
    ensureSpace(rowH, true)

    let x = contentLeft
    page.drawRectangle({
      x: contentLeft,
      y: y - rowH,
      width: contentWidth,
      height: rowH,
      borderColor: rgb(0.2, 0.2, 0.2),
      borderWidth: 0.6,
    })
    wrapped.forEach((lines, columnIndex) => {
      const column = columns[columnIndex]!
      const blockH = lines.length * 10
      let textY = y - (rowH - blockH) / 2 - 8
      for (const line of lines) {
        const textW = regular.widthOfTextAtSize(line, 8)
        const textX = column.align === "center" ? x + (column.width - textW) / 2 : x + 4
        page.drawText(line, { x: textX, y: textY, size: 8, font: regular, color: rgb(0.1, 0.1, 0.1) })
        textY -= 10
      }
      x += column.width
      if (columnIndex < columns.length - 1) {
        page.drawLine({
          start: { x, y },
          end: { x, y: y - rowH },
          thickness: 0.5,
          color: rgb(0.25, 0.25, 0.25),
        })
      }
    })
    y -= rowH
  })

  if (input.settings.showExaminationInstructions) {
    const instructions = resolveHallTicketInstructionLines(input.settings, input.context.generalInstructions)
    ensureSpace(28)
    y -= 14
    page.drawText("IMPORTANT INSTRUCTIONS:", {
      x: contentLeft,
      y: y - 10,
      size: 10,
      font: bold,
      color: rgb(0.08, 0.08, 0.08),
    })
    y -= 16
    for (const instruction of instructions) {
      const lines = wrapPdfText(instruction, regular, 8, contentWidth)
      ensureSpace(lines.length * 10 + 4)
      for (const line of lines) {
        page.drawText(line, { x: contentLeft, y: y - 8, size: 8, font: regular, color: rgb(0.12, 0.12, 0.12) })
        y -= 10
      }
      y -= 2
    }
  }

  const signatureBlock = 110
  ensureSpace(signatureBlock)
  const signatureTop = HALL_TICKET_MARGIN + HALL_TICKET_FOOTER + signatureBlock
  if (y > signatureTop + 12) {
    y = signatureTop
  }
  if (input.settings.showSignatureArea) {
    page.drawText("Student Signature", {
      x: contentLeft,
      y: y - 52,
      size: 9,
      font: bold,
      color: rgb(0.1, 0.1, 0.1),
    })
    if (principalSignature) {
      const maxW = 120
      const maxH = 36
      const scale = Math.min(maxW / principalSignature.width, maxH / principalSignature.height)
      const drawW = principalSignature.width * scale
      const drawH = principalSignature.height * scale
      page.drawImage(principalSignature, {
        x: contentRight - drawW,
        y: y - 16 - drawH,
        width: drawW,
        height: drawH,
      })
    }
    page.drawText("Principal", {
      x: contentRight - bold.widthOfTextAtSize("Principal", 9),
      y: y - 52,
      size: 9,
      font: bold,
      color: rgb(0.1, 0.1, 0.1),
    })
  }
  if (input.settings.showSealArea) {
    const sealW = 64
    const sealH = 64
    const sealX = (PAGE_WIDTH - sealW) / 2
    if (schoolSeal) {
      const scale = Math.min(sealW / schoolSeal.width, sealH / schoolSeal.height)
      const drawW = schoolSeal.width * scale
      const drawH = schoolSeal.height * scale
      page.drawImage(schoolSeal, {
        x: sealX + (sealW - drawW) / 2,
        y: y - 16 - drawH,
        width: drawW,
        height: drawH,
      })
    } else {
      page.drawRectangle({
        x: sealX,
        y: y - 68,
        width: sealW,
        height: 48,
        borderColor: rgb(0.55, 0.55, 0.55),
        borderWidth: 0.6,
      })
      const sealLabel = "School Seal"
      page.drawText(sealLabel, {
        x: sealX + (sealW - regular.widthOfTextAtSize(sealLabel, 8)) / 2,
        y: y - 46,
        size: 8,
        font: regular,
        color: rgb(0.35, 0.35, 0.35),
      })
    }
  }

  const generatedLabel = `Date: ${input.context.generatedAt
    .toLocaleString("en-IN", {
      day: "numeric",
      month: "long",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
    })
    .replace(" at ", ", ")}`
  page.drawText(pdfSafe(generatedLabel), {
    x: contentLeft,
    y: HALL_TICKET_MARGIN + HALL_TICKET_FOOTER - 4,
    size: 8,
    font: bold,
    color: rgb(0.15, 0.15, 0.15),
  })

  const totalPages = pages.length
  pages.forEach((ticketPage, index) => {
    const pageLabel = `Page ${index + 1} of ${totalPages}`
    const pageLabelWidth = bold.widthOfTextAtSize(pageLabel, 8)
    ticketPage.drawText(pageLabel, {
      x: (PAGE_WIDTH - pageLabelWidth) / 2,
      y: HALL_TICKET_MARGIN + 10,
      size: 8,
      font: bold,
      color: rgb(0.15, 0.15, 0.15),
    })
    if (index < totalPages - 1) {
      const pto = "P.T.O."
      ticketPage.drawText(pto, {
        x: contentRight - bold.widthOfTextAtSize(pto, 8),
        y: HALL_TICKET_MARGIN + 10,
        size: 8,
        font: bold,
        color: rgb(0.15, 0.15, 0.15),
      })
    }
  })

  return pdf.save()
}

export async function buildZipFromFiles(files: Array<{ name: string; bytes: Uint8Array }>): Promise<Uint8Array> {
  const { zipSync } = await import("fflate")
  const entries: Record<string, Uint8Array> = {}
  for (const file of files) {
    entries[file.name] = file.bytes
  }
  return zipSync(entries)
}