import { csvWithBom } from "../../../lib/spreadsheet/csv"
import { writeXlsxWorkbook } from "../../../lib/spreadsheet/xlsx"

import { STUDENT_IMPORT_HEADERS, TEACHER_IMPORT_HEADERS } from "./fields"

const STUDENT_INSTRUCTIONS = [
  "Student import template",
  "Do not rename column headers.",
  "Each row is one student. Dates use DD/MM/YYYY.",
  "Academic year, grade, and section must match existing school records (name or code).",
  "photo_url: optional link to a student photo (http or https).",
  "At least one parent/guardian (parent1_*) is required per row.",
  "parent1_is_primary / parent2_is_primary: yes or no. Only one primary per student.",
  "create_portal_account: yes/no (default yes). student_password is optional; if omitted, initial password is date of birth as DDMMYYYY.",
  "Existing students (same admission number or roll in section) are flagged, not updated.",
]

const TEACHER_INSTRUCTIONS = [
  "Teacher import template",
  "Do not rename column headers.",
  "photo_url: optional link to a teacher photo (http or https).",
  "Dates use DD/MM/YYYY. work_email is required and becomes the portal username when an account is created.",
  "department: department name or code. reporting_manager_employee_id: existing employee ID.",
  "Subject, section, and class teacher assignment columns are optional - leave them blank if not needed.",
  "When you use class teacher or section slots, fill academic year, grade, and section together for that slot.",
  "create_portal_account: yes/no (default yes). teacher_password optional; if omitted, a unique temporary password is assigned.",
]

const studentExample1 = [
  "Aarav",
  "",
  "Sharma",
  "",
  "15/08/2012",
  "male",
  "B+",
  "ADM-2025-001",
  "Indian",
  "Hindi",
  "Little Stars School",
  "",
  "",
  "",
  "",
  "2025-26",
  "5",
  "A",
  "12",
  "12 MG Road",
  "Near City Park",
  "Bengaluru",
  "Karnataka",
  "560001",
  "India",
  "Rajesh Sharma",
  "father",
  "9876543210",
  "",
  "rajesh@example.com",
  "Engineer",
  "yes",
  "yes",
  "Priya Sharma",
  "mother",
  "9876543211",
  "",
  "",
  "",
  "no",
  "no",
  "",
  "",
  "",
  "",
  "",
  "",
  "",
  "",
  "yes",
  "",
]

function rowFromHeaders(headers: readonly string[], values: string[]): string[] {
  return headers.map((_, i) => values[i] ?? "")
}

export function studentTemplateCsv(): Buffer {
  return csvWithBom([[...STUDENT_IMPORT_HEADERS], rowFromHeaders(STUDENT_IMPORT_HEADERS, studentExample1)])
}

export async function studentTemplateXlsx(): Promise<Buffer> {
  return writeXlsxWorkbook("Students", [...STUDENT_IMPORT_HEADERS], [rowFromHeaders(STUDENT_IMPORT_HEADERS, studentExample1)], {
    instructions: STUDENT_INSTRUCTIONS,
  })
}

const teacherExample1 = [
  "Meera",
  "",
  "Nair",
  "",
  "10/03/1990",
  "female",
  "",
  "meera.personal@example.com",
  "9123456789",
  "",
  "",
  "Senior Teacher",
  "Science",
  "full_time",
  "active",
  "01/06/2020",
  "",
  "meera.nair@school.example.com",
  "9123456780",
  "B.Ed",
  "Mathematics",
  "8",
  "45 School Lane",
  "",
  "Chennai",
  "Tamil Nadu",
  "600001",
  "India",
  "Anil Nair",
  "Spouse",
  "9123456700",
  "",
  "2025-26",
  "Mathematics",
  "10",
  "A",
  "yes",
  "",
  "",
  "",
  "",
  "",
  "",
  "",
  "",
  "",
  "",
  "",
  "",
  "",
  "",
  "",
  "",
  "",
  "",
  "",
  "",
  "",
  "",
  "",
  "",
  "",
  "",
  "",
  "",
  "yes",
  "",
]

export function teacherTemplateCsv(): Buffer {
  return csvWithBom([[...TEACHER_IMPORT_HEADERS], rowFromHeaders(TEACHER_IMPORT_HEADERS, teacherExample1)])
}

export async function teacherTemplateXlsx(): Promise<Buffer> {
  return writeXlsxWorkbook("Teachers", [...TEACHER_IMPORT_HEADERS], [rowFromHeaders(TEACHER_IMPORT_HEADERS, teacherExample1)], {
    instructions: TEACHER_INSTRUCTIONS,
  })
}