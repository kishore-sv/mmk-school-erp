export const APPLICATION_STATUSES = [
  "draft",
  "submitted",
  "under_review",
  "correction_required",
  "accepted",
  "rejected",
  "withdrawn",
  "enrolled",
] as const

export type ApplicationStatus = (typeof APPLICATION_STATUSES)[number]

export type PaginationMeta = {
  page: number
  pageSize: number
  total: number
  totalPages: number
}

export type EnrolledAdmissionListItem = AdmissionApplicationListItem & {
  enrollment?: {
    studentId: string
    studentName: string
    admissionNumber: string | null
    rollNumber: string | null
    sectionName: string | null
    enrolledAt: string | null
    enrolledOn: string | null
    parentName: string | null
    studentPortalStatus: string
    parentPortalStatus: string | null
  } | null
}

export type EnrollmentActivityItem = {
  id: string
  applicationId: string
  applicationNumber: string
  studentName: string
  kind: string
  summary: string
  actorLabel: string | null
  createdAt: string
}

export type EnrollmentSectionPlacement = {
  sectionId: string
  gradeId: string
  academicYearId: string
  capacityConfigured: boolean
  capacity: number | null
  occupied: number
  available: number | null
  isFull: boolean
}

export type AdmissionApplicationListItem = {
  id: string
  applicationNumber: string
  status: ApplicationStatus
  academicYearId: string
  academicYearName?: string | null
  gradeId: string
  gradeName?: string | null
  applicantFirstName: string
  applicantLastName: string
  dateOfBirth: string
  parentName?: string | null
  parentPhone?: string | null
  parentEmail?: string | null
  submittedAt?: string | null
  acceptedAt?: string | null
  updatedAt: string
  paymentStatus: string
  correctionOverdue?: boolean
}

export type AdmissionApplicationDetail = AdmissionApplicationListItem & {
  gender?: string | null
  address?: string | null
  addressLine1?: string | null
  addressLine2?: string | null
  city?: string | null
  state?: string | null
  postalCode?: string | null
  parentFirstName?: string | null
  parentLastName?: string | null
  enrolledAt?: string | null
  enrolledStudentId?: string | null
  previousSchool?: string | null
  formData?: Record<string, unknown>
  correctionDeadline?: string | null
  rejectionReason?: string | null
  statusVersion: number
  parentProfile?: { id: string; fullName: string } | null
  payment: {
    status: string
    amountPaise?: number | null
    transactionRef?: string | null
    paidAt?: string | null
  }
  activeCorrection?: {
    id: string
    fieldKeys: string[]
    documentKeys: string[]
    instructions: string
    deadline?: string | null
    createdAt: string
  } | null
  documents?: AdmissionApplicationDocument[]
  activity?: AdmissionApplicationActivityEntry[]
  internalNotes?: AdmissionApplicationAdminNote[]
}

export type AdmissionApplicationDocument = {
  id: string
  documentKey: string
  label: string
  fileName: string
  mimeType?: string | null
  uploadedAt: string
  reviewStatus?: string | null
}

export type AdmissionApplicationActivityEntry = {
  id: string
  kind: string
  summary: string
  visibility: "parent_visible" | "admin_only"
  createdAt: string
  actorLabel?: string | null
}

export type AdmissionApplicationAdminNote = {
  id: string
  body: string
  createdAt: string
  authorLabel: string
}

export type EnquiryChannel = "parent_query" | "public_contact"
export type EnquiryStatus = "open" | "in_progress" | "waiting_for_parent" | "resolved"

export type AdmissionEnquiryListItem = {
  id: string
  channel: EnquiryChannel
  referenceNumber: string
  status: EnquiryStatus
  subject: string
  contactName: string
  contactEmail?: string | null
  contactPhone?: string | null
  messagePreview?: string | null
  hasAttachment?: boolean
  applicationId?: string | null
  applicationNumber?: string | null
  createdAt: string
  updatedAt: string
  lastReplyAt?: string | null
}

export type AdmissionEnquiryMessage = {
  id: string
  authorKind: string
  body: string
  createdAt: string
  senderLabel?: string | null
  attachment?: {
    uploadId: string
    messageId: string
    contentType: string
    fileName: string
  } | null
}

export type AdmissionEnquiryInternalNote = {
  id: string
  body: string
  createdAt: string
  authorLabel: string
}

export type AdmissionEnquiryStatusHistoryEntry = {
  id: string
  fromStatus: EnquiryStatus | null
  toStatus: EnquiryStatus
  actorKind: string
  note?: string | null
  createdAt: string
}

export type AdmissionEnquiryDetail = AdmissionEnquiryListItem & {
  followUpOutcome?: string | null
  messages?: AdmissionEnquiryMessage[]
  internalNotes?: AdmissionEnquiryInternalNote[]
  statusHistory?: AdmissionEnquiryStatusHistoryEntry[]
}