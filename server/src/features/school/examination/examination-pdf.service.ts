import { PDFDocument, StandardFonts, rgb, type PDFImage, type PDFFont, type PDFPage } from "pdf-lib"

import { env } from "../../../config"
import { createStorageProvider } from "../../../storage"

export type ExaminationPdfSettings = {
  showLogo: boolean
  showStudentPhoto: boolean
  showAddress: boolean
  showContactDetails: boolean
  showSignatureArea: boolean
  showSealArea: boolean
  showExaminationInstructions: boolean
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
}

export type TimetablePdfRow = {
  subjectName: string
  examDate: string
  examStartTime: string
  examEndTime: string
  durationLabel: string | null
  roomName: string | null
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
    { label: "Start", width: 48 },
    { label: "End", width: 48 },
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

  const sorted = [...input.rows].sort((a, b) => {
    if (a.examDate !== b.examDate) {
      return a.examDate.localeCompare(b.examDate)
    }
    return a.examStartTime.localeCompare(b.examStartTime)
  })

  for (const row of sorted) {
    if (y < MARGIN + 80) {
      break
    }
    x = MARGIN
    const values = [
      row.examDate,
      row.subjectName,
      row.examStartTime,
      row.examEndTime,
      row.durationLabel ?? "—",
      row.roomName ?? "—",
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

export async function buildHallTicketPdf(input: {
  branding: SchoolPdfBranding
  settings: ExaminationPdfSettings
  student: HallTicketPdfStudent
  context: HallTicketPdfContext
}): Promise<Uint8Array> {
  const pdf = await PDFDocument.create()
  const page = pdf.addPage([PAGE_WIDTH, PAGE_HEIGHT])
  const regular = await pdf.embedFont(StandardFonts.Helvetica)
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold)
  const logo =
    input.settings.showLogo && input.branding.logoBytes ? await loadImage(pdf, input.branding.logoBytes) : null
  const photo =
    input.settings.showStudentPhoto && input.student.photoBytes
      ? await loadImage(pdf, input.student.photoBytes)
      : null

  let y = PAGE_HEIGHT - MARGIN
  y = await drawSchoolHeader(page, input.branding, input.settings, "EXAMINATION HALL TICKET", { regular, bold }, logo, y)

  if (photo) {
    const photoW = 72
    const scale = photoW / photo.width
    const photoH = photo.height * scale
    page.drawImage(photo, {
      x: PAGE_WIDTH - MARGIN - photoW,
      y: y - photoH + 10,
      width: photoW,
      height: photoH,
    })
    page.drawRectangle({
      x: PAGE_WIDTH - MARGIN - photoW - 1,
      y: y - photoH + 9,
      width: photoW + 2,
      height: photoH + 2,
      borderColor: rgb(0.7, 0.7, 0.7),
      borderWidth: 0.5,
    })
  }

  const studentLines = [
    `Name: ${input.student.displayName}`,
    input.student.admissionNumber ? `Admission No.: ${input.student.admissionNumber}` : null,
    `Roll No.: ${input.student.rollNumber}`,
    `Class / Section: ${input.student.gradeName} - ${input.student.sectionName}`,
    `Academic Year: ${input.student.academicYearName}`,
    `Examination: ${input.context.examinationName}`,
  ].filter(Boolean) as string[]

  page.drawText("Student Information", { x: MARGIN, y: y - 12, size: 10, font: bold, color: rgb(0.15, 0.15, 0.15) })
  y -= 20
  for (const line of studentLines) {
    page.drawText(line, { x: MARGIN, y: y - 11, size: 9.5, font: regular, color: rgb(0.15, 0.15, 0.15) })
    y -= 14
  }
  y -= 10

  page.drawText("Examination Schedule", { x: MARGIN, y: y - 12, size: 10, font: bold, color: rgb(0.15, 0.15, 0.15) })
  y -= 20

  const columns = [
    { label: "Date", width: 72 },
    { label: "Subject", width: 120 },
    { label: "Start", width: 44 },
    { label: "End", width: 44 },
    { label: "Room", width: 80 },
  ]
  let x = MARGIN
  for (const column of columns) {
    page.drawText(column.label, { x, y: y - 10, size: 9, font: bold, color: rgb(0.2, 0.2, 0.2) })
    x += column.width
  }
  y -= 14

  const sorted = [...input.context.rows].sort((a, b) => {
    if (a.examDate !== b.examDate) {
      return a.examDate.localeCompare(b.examDate)
    }
    return a.examStartTime.localeCompare(b.examStartTime)
  })
  for (const row of sorted) {
    x = MARGIN
    const values = [row.examDate, row.subjectName, row.examStartTime, row.examEndTime, row.roomName ?? "—"]
    for (let i = 0; i < columns.length; i += 1) {
      const text = values[i]!.length > 26 ? `${values[i]!.slice(0, 25)}…` : values[i]!
      page.drawText(text, { x, y: y - 10, size: 9, font: regular, color: rgb(0.15, 0.15, 0.15) })
      x += columns[i]!.width
    }
    y -= 14
  }

  if (input.settings.showExaminationInstructions && input.context.generalInstructions?.trim()) {
    y -= 8
    page.drawText("Instructions", { x: MARGIN, y: y - 12, size: 10, font: bold, color: rgb(0.15, 0.15, 0.15) })
    y -= 16
    for (const line of input.context.generalInstructions.trim().split(/\n+/).slice(0, 8)) {
      page.drawText(line.slice(0, 105), { x: MARGIN, y: y - 10, size: 9, font: regular, color: rgb(0.2, 0.2, 0.2) })
      y -= 12
    }
  }

  y = MARGIN + 52
  if (input.settings.showSignatureArea) {
    page.drawText("Class Teacher / Principal", { x: MARGIN, y, size: 9, font: regular, color: rgb(0.3, 0.3, 0.3) })
    page.drawLine({ start: { x: MARGIN, y: y + 14 }, end: { x: MARGIN + 150, y: y + 14 }, thickness: 0.5, color: rgb(0.6, 0.6, 0.6) })
  }
  if (input.settings.showSealArea) {
    page.drawText("School Seal", { x: PAGE_WIDTH - MARGIN - 90, y, size: 9, font: regular, color: rgb(0.3, 0.3, 0.3) })
    page.drawRectangle({
      x: PAGE_WIDTH - MARGIN - 90,
      y: y + 4,
      width: 80,
      height: 80,
      borderColor: rgb(0.75, 0.75, 0.75),
      borderWidth: 0.5,
    })
  }

  const generatedLabel = `Generated on ${input.context.generatedAt.toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}`
  page.drawText(generatedLabel, {
    x: MARGIN,
    y: MARGIN + 18,
    size: 8,
    font: regular,
    color: rgb(0.45, 0.45, 0.45),
  })
  page.drawText("This hall ticket must be presented at each examination.", {
    x: MARGIN,
    y: MARGIN + 6,
    size: 8,
    font: regular,
    color: rgb(0.45, 0.45, 0.45),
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