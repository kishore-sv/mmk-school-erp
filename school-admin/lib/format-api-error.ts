import type { ApiFailure } from "@/lib/api"

const CODE_MESSAGES: Record<string, string> = {
  VALIDATION_ERROR: "Check the highlighted fields and try again.",
  ROLL_TAKEN: "That roll number is already assigned in this section.",
  USERNAME_TAKEN: "That login username is already in use.",
  NO_LINKED_STUDENT: "Link at least one student before creating a parent portal account.",
  DUPLICATE: "A record with these details already exists.",
  NO_ACTIVE_YEAR: "Activate an academic year before adding students.",
  STUDENT_ARCHIVED: "Archived students cannot be edited.",
  INVALID_DOB: "Enter a valid date of birth (YYYY-MM-DD).",
  UNAUTHENTICATED: "Your session expired. Sign in again to continue.",
  NOT_FOUND: "That item could not be found. It may have been removed.",
  HOLIDAY_TIMETABLE_CONFLICT: "Classes are already scheduled on this holiday date.",
  TIMETABLE_CONFLICT: "This change conflicts with another scheduled class.",
  STALE_REVISION: "The timetable changed while you were editing. Reload and try again.",
  PERIOD_IN_USE: "This period or room is still used by scheduled classes.",
  INTERNAL_ERROR:
    "Something went wrong on our side. Try again in a moment, or contact support if it keeps happening.",
  FEE_CREDENTIALS_NOT_CONFIGURED:
    "The server is not configured to store payment gateway secrets. Ask your platform team to set FEE_CREDENTIAL_ENCRYPTION_KEY and redeploy.",
  PROVIDER_NOT_CONFIGURED:
    "Payment gateway credentials are incomplete. Re-save settings under Settings → Payment gateways.",
  PROVIDER_INACTIVE:
    "Online payments are not enabled yet. In Settings → Payment gateways, configure and activate Paytm or Razorpay.",
  PROVIDER_DISABLED:
    "This payment gateway is not available for your school. Contact platform support or choose another gateway.",
}

const FIELD_LABELS: Record<string, string> = {
  name: "Name",
  code: "Code",
  startDate: "Start date",
  endDate: "End date",
  admissionStartDate: "Admission start",
  admissionEndDate: "Admission end",
  passPercentage: "Pass percentage",
  minPercentage: "Minimum percentage",
  maxPercentage: "Maximum percentage",
  startTime: "Start time",
  endTime: "End time",
  title: "Title",
  description: "Description",
  email: "Email",
  phone: "Phone",
  adminPassword: "Password",
  adminPasswordConfirm: "Confirm password",
  firstName: "First name",
  middleName: "Middle name",
  lastName: "Last name",
  dateOfBirth: "Date of birth",
  rollNumber: "Roll number",
  admissionNumber: "Admission number",
  academicYearId: "Academic year",
  gradeId: "Grade",
  sectionId: "Section",
  addressLine1: "Address line 1",
  addressLine2: "Address line 2",
  city: "City",
  state: "State",
  postalCode: "Postal code",
  country: "Country",
  guardians: "Parent/guardian",
  fullName: "Full name",
  relationshipType: "Relationship",
  phoneAlt: "Alternate phone",
  employeeId: "Employee ID",
  workEmail: "Work email",
  workPhone: "Work phone",
  designation: "Designation",
  departmentId: "Department",
  joiningDate: "Joining date",
  reportingManagerId: "Reporting manager",
  employmentType: "Employment type",
  employmentStatus: "Employment status",
  qualification: "Qualification",
  specialization: "Specialization",
  yearsExperience: "Years of experience",
  emergencyContactName: "Emergency contact name",
  emergencyContactRelationship: "Emergency contact relationship",
  emergencyContactPhone: "Emergency contact phone",
  internalNotes: "Internal notes",
  subjectAssignments: "Subject assignments",
  sectionAssignments: "Section assignments",
  linkedStudents: "Linked students",
  parentNumber: "Parent number",
  occupation: "Occupation",
  headStaffId: "Department head",
  shortBreakAfterPeriods: "Short breaks after periods",
  lunchAfterPeriod: "Lunch after period",
  schoolStartTime: "School start",
  teachingPeriodCount: "Teaching periods",
  teachingDurationMinutes: "Period duration",
  shortBreakMinutes: "Short break",
  lunchMinutes: "Lunch",
  periodId: "Period",
  targetDate: "Destination date",
  targetPeriodId: "Destination period",
  occurrenceDate: "Occurrence date",
  changeScope: "Change scope",
}

function labelForPath(path: string) {
  const segments = path.split(".")
  const key = segments[segments.length - 1] ?? path
  if (key === "guardians" || /^guardians\.\d+$/.test(path)) {
    const indexMatch = /^guardians\.(\d+)/.exec(path)
    if (indexMatch) {
      return `Parent/guardian ${Number(indexMatch[1]) + 1}`
    }
    return "Parent/guardian"
  }
  if (key === "linkedStudents" || /^linkedStudents\.\d+$/.test(path)) {
    const indexMatch = /^linkedStudents\.(\d+)/.exec(path)
    if (indexMatch) {
      return `Linked student ${Number(indexMatch[1]) + 1}`
    }
    return "Linked students"
  }
  return FIELD_LABELS[key] ?? key.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/^./, (c) => c.toUpperCase())
}

function humanizeZodMessage(message: string, path: string): string {
  const trimmed = message.trim()
  if (/must match pattern/i.test(trimmed) || /^Invalid string:/i.test(trimmed)) {
    if (path.includes("Date") || path.includes("date") || path === "dateOfBirth" || /\d{4}-\d{2}-\d{2}/.test(trimmed)) {
      return "Use the format YYYY-MM-DD."
    }
    if (path.includes("Time") || path.includes("time")) {
      return "Enter a time with AM or PM (for example 9:00 AM)."
    }
    if (path.includes("code") || path.includes("Code")) {
      return "Use letters, numbers, hyphens, or underscores."
    }
    if (path.includes("phone") || path === "phone" || path === "phoneAlt") {
      return "Enter a valid phone number."
    }
    return "Enter a valid value."
  }
  if (/^Invalid url/i.test(trimmed)) {
    return "Enter a valid URL."
  }
  if (/^Invalid email/i.test(trimmed)) {
    return "Enter a valid email address."
  }
  if (/too small|at least \d+ character/i.test(trimmed)) {
    const minMatch = trimmed.match(/at least (\d+)/i)
    if (minMatch) {
      return `Enter at least ${minMatch[1]} characters.`
    }
    return "This field is required."
  }
  return trimmed.replace(/^Invalid (string|input):\s*/i, "")
}

function isGenericMessage(message: string | undefined): boolean {
  const m = message?.trim() ?? ""
  return !m || m === "Check the submitted fields." || m === "The request could not be completed."
}

function messageFromCode(code: string | undefined, status: number): string {
  if (code && CODE_MESSAGES[code]) {
    return CODE_MESSAGES[code]
  }
  if (status === 401) {
    return CODE_MESSAGES.UNAUTHENTICATED
  }
  if (status === 404) {
    return CODE_MESSAGES.NOT_FOUND
  }
  if (status >= 500) {
    return CODE_MESSAGES.INTERNAL_ERROR
  }
  return "Check the form and try again."
}

/** Stale class/section selection or a mismatched scope triple (usually after filter changes). */
export function isExaminationScopeNotFoundError(caught: unknown): boolean {
  const failure = caught as ApiFailure
  if (failure.status !== 404 || failure.code !== "NOT_FOUND") {
    return false
  }
  const message = failure.message?.toLowerCase() ?? ""
  return message.includes("section was not found") || message.includes("academic year was not found")
}

/** User-facing toast description from an API validation or business error. */
export function formatApiFailureDescription(caught: unknown): string {
  const failure = caught as ApiFailure
  const status = typeof failure.status === "number" ? failure.status : 0

  const details = failure.details?.filter((entry) => entry.message?.trim())
  if (details && details.length > 0) {
    return details
      .slice(0, 3)
      .map((entry) => {
        const pathKey = entry.path.split(".").pop() ?? entry.path
        const message = humanizeZodMessage(entry.message, pathKey)
        const label = labelForPath(entry.path)
        if (message.toLowerCase().startsWith(label.toLowerCase())) {
          return message
        }
        return `${label}: ${message}`
      })
      .join(" ")
  }

  const summary = failure.message?.trim()
  if (summary && !isGenericMessage(summary)) {
    return summary
  }

  if (failure.code) {
    return messageFromCode(failure.code, status)
  }

  if (status >= 400 && status < 500 && summary) {
    return summary
  }

  if (status) {
    return messageFromCode(undefined, status)
  }

  if (caught instanceof Error && caught.message?.trim() && caught.message !== "Error") {
    return caught.message.trim()
  }

  return "Check the form and try again."
}