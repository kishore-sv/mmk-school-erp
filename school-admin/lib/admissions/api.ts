import { api, type ApiFailure } from "@/lib/api"

import type {
  AdmissionApplicationDetail,
  AdmissionApplicationListItem,
  EnrolledAdmissionListItem,
  EnrollmentActivityItem,
  EnrollmentSectionPlacement,
  PaginationMeta,
} from "./types"

export function isAdmissionApiUnavailable(error: unknown): boolean {
  const status = (error as ApiFailure)?.status
  return status === 404 || status === 501
}

type ListResponse<T> = {
  items: T[]
  pagination: PaginationMeta
}

export async function probeAdmissionApplicationsApi(): Promise<"available" | "unavailable"> {
  try {
    await api<ListResponse<AdmissionApplicationListItem>>(
      "/admission-applications?page=1&pageSize=1",
    )
    return "available"
  } catch (error) {
    if (isAdmissionApiUnavailable(error)) {
      return "unavailable"
    }
    throw error
  }
}

export async function probeAdmissionEnquiriesApi(): Promise<"available" | "unavailable"> {
  try {
    await api<ListResponse<import("./types").AdmissionEnquiryListItem>>("/admission-enquiries?page=1&pageSize=1")
    return "available"
  } catch (error) {
    if (isAdmissionApiUnavailable(error)) {
      return "unavailable"
    }
    throw error
  }
}

export async function listAdmissionApplications(params: URLSearchParams) {
  return api<ListResponse<AdmissionApplicationListItem>>(`/admission-applications?${params}`)
}

export async function getAdmissionApplication(id: string) {
  return api<AdmissionApplicationDetail>(`/admission-applications/${id}`)
}

export async function startApplicationReview(id: string, expectedStatusVersion: number) {
  return api<AdmissionApplicationDetail>(`/admission-applications/${id}/start-review`, {
    method: "POST",
    body: JSON.stringify({ expectedStatusVersion }),
  })
}

export async function acceptApplication(id: string, expectedStatusVersion: number) {
  return api<AdmissionApplicationDetail>(`/admission-applications/${id}/accept`, {
    method: "POST",
    body: JSON.stringify({ expectedStatusVersion }),
  })
}

export async function rejectApplication(id: string, expectedStatusVersion: number, reason?: string) {
  return api<AdmissionApplicationDetail>(`/admission-applications/${id}/reject`, {
    method: "POST",
    body: JSON.stringify({ expectedStatusVersion, reason }),
  })
}

export async function reopenApplication(id: string, expectedStatusVersion: number) {
  return api<AdmissionApplicationDetail>(`/admission-applications/${id}/reopen`, {
    method: "POST",
    body: JSON.stringify({ expectedStatusVersion }),
  })
}

export async function requestApplicationCorrections(
  id: string,
  body: {
    expectedStatusVersion: number
    fieldKeys: string[]
    documentKeys: string[]
    instructions: string
    deadline?: string
  },
) {
  return api<AdmissionApplicationDetail>(`/admission-applications/${id}/request-corrections`, {
    method: "POST",
    body: JSON.stringify(body),
  })
}

export async function addApplicationNote(id: string, body: string) {
  return api<{ note: { id: string } }>(`/admission-applications/${id}/notes`, {
    method: "POST",
    body: JSON.stringify({ body }),
  })
}

export async function getApplicationDocumentDownload(id: string, documentId: string) {
  return api<{ url: string; expiresAt: string; fileName: string }>(
    `/admission-applications/${id}/documents/${documentId}/download`,
  )
}

export async function listEnrollmentPending(params: URLSearchParams) {
  return api<ListResponse<AdmissionApplicationListItem>>(`/admission-enrollments/pending?${params}`)
}

export async function listEnrolledFromAdmissions(params: URLSearchParams) {
  return api<ListResponse<EnrolledAdmissionListItem>>(`/admission-enrollments/enrolled?${params}`)
}

export async function listEnrollmentActivity(params: URLSearchParams) {
  return api<ListResponse<EnrollmentActivityItem>>(`/admission-enrollments/activity?${params}`)
}

export async function getEnrollmentSectionPlacement(academicYearId: string, sectionId: string) {
  const params = new URLSearchParams({ academicYearId, sectionId })
  return api<EnrollmentSectionPlacement>(`/admission-enrollments/section-placement?${params}`)
}

export type EnrollFromApplicationBody = {
  expectedStatusVersion: number
  clientSubmitKey?: string
  academicYearId: string
  gradeId: string
  sectionId: string
  rollNumber: string
  admissionNumber?: string
  parentProfileId: string
  relationshipType: "father" | "mother" | "guardian" | "grandparent" | "other"
  enableStudentPortal: boolean
  enableParentPortal: boolean
  capacityOverride?: boolean
  student?: {
    firstName?: string
    middleName?: string
    lastName?: string
    dateOfBirth?: string
    gender?: "female" | "male" | "other" | "prefer_not_to_say"
    previousSchool?: string
    addressLine1?: string
    addressLine2?: string
    city?: string
    state?: string
    postalCode?: string
    country?: string
  }
}

export type EnrollFromApplicationResult = {
  applicationId: string
  student: {
    id: string
    studentNumber: string
    admissionNumber: string | null
    displayName: string
    rollNumber: string | null
  }
}

export async function enrollFromApplication(applicationId: string, body: EnrollFromApplicationBody) {
  return api<EnrollFromApplicationResult>(`/admission-enrollments/${applicationId}/enroll`, {
    method: "POST",
    body: JSON.stringify(body),
  })
}

export async function listAdmissionEnquiries(params: URLSearchParams) {
  return api<ListResponse<import("./types").AdmissionEnquiryListItem>>(`/admission-enquiries?${params}`)
}

export async function getAdmissionEnquiry(id: string) {
  return api<import("./types").AdmissionEnquiryDetail>(`/admission-enquiries/${id}`)
}

export async function replyAdmissionEnquiry(id: string, body: { message: string; attachmentUploadId?: string; status?: string }) {
  return api<import("./types").AdmissionEnquiryDetail>(`/admission-enquiries/${id}/replies`, {
    method: "POST",
    body: JSON.stringify(body),
  })
}

export async function updateAdmissionEnquiryStatus(id: string, body: { status: string; note?: string }) {
  return api<import("./types").AdmissionEnquiryDetail>(`/admission-enquiries/${id}/status`, {
    method: "POST",
    body: JSON.stringify(body),
  })
}

export async function addAdmissionEnquiryNote(id: string, body: string) {
  return api<import("./types").AdmissionEnquiryDetail>(`/admission-enquiries/${id}/notes`, {
    method: "POST",
    body: JSON.stringify({ body }),
  })
}

export async function recordPublicEnquiryFollowUp(
  id: string,
  body: { followUpOutcome: string; status?: string },
) {
  return api<import("./types").AdmissionEnquiryDetail>(`/admission-enquiries/${id}/follow-up`, {
    method: "POST",
    body: JSON.stringify(body),
  })
}

export async function getAdmissionEnquiryAttachmentDownload(enquiryId: string, messageId: string) {
  return api<{ url: string; expiresAt: string; fileName: string }>(
    `/admission-enquiries/${enquiryId}/messages/${messageId}/download`,
  )
}

export type AdmissionDashboardResponse = {
  generatedAt: string
  timezone: string
  filters: {
    academicYearId: string | null
    gradeId: string | null
    fromDate: string | null
    toDate: string | null
    trendGranularity: "daily" | "weekly" | "monthly"
  }
  visibility: {
    applications: boolean
    enquiries: boolean
    enrollment: boolean
    payments: boolean
  }
  summary: {
    totalApplications: number
    newApplications: number
    submittedApplications: number
    underReviewApplications: number
    correctionRequiredApplications: number
    acceptedApplications: number
    rejectedApplications: number
    enrolledStudents: number
    pendingEnrollment: number
    totalAdmissionEnquiries: number
  }
  statusDistribution: Array<{ status: string; count: number; percentage: number }>
  applicationTrends: Array<{ period: string; count: number }>
  classWise: Array<{
    gradeId: string
    gradeName: string
    gradeCode: string
    total: number
    accepted: number
    rejected: number
    pending: number
    enrolled: number
  }>
  admissionFunnel: Array<{
    stage: string
    label: string
    count: number
    conversionFromPrevious: number | null
  }>
  pendingTasks: {
    awaitingReview: number
    pendingCorrection: number
    overdueCorrection: number
    awaitingEnrollment: number
    parentQueriesOpen: number
    publicEnquiriesOpen: number
    paymentAttention: number
    enrollmentFailures: number
  }
  enrollmentAnalytics: {
    acceptedApplications: number
    pendingEnrollment: number
    enrolledStudents: number
    conversionRate: number
    classWiseEnrolled: Array<{ gradeId: string; gradeName: string; enrolled: number }>
  }
  enquiryAnalytics: {
    parentQueries: Record<string, number>
    publicContact: Record<string, number>
    totalEnquiries: number
  } | null
  paymentAnalytics:
    | { enabled: false }
    | {
        enabled: true
        successfulCount: number
        pendingCount: number
        failedCount: number
        collectedPaise: number
        refundPaise: number
        netCollectedPaise: number
      }
    | null
}

export type AdmissionDashboardActivityResponse = {
  items: Array<{
    id: string
    kind: string
    description: string
    reference: string
    applicationId: string | null
    enquiryId: string | null
    occurredAt: string
    actorLabel: string | null
  }>
  pagination: PaginationMeta
}

export async function getAdmissionDashboard(query: Record<string, string | undefined>) {
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(query)) {
    if (value) params.set(key, value)
  }
  const suffix = params.toString() ? `?${params.toString()}` : ""
  return api<AdmissionDashboardResponse>(`/admission-dashboard${suffix}`)
}

export async function listAdmissionDashboardActivity(query: Record<string, string | undefined>) {
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(query)) {
    if (value) params.set(key, value)
  }
  const suffix = params.toString() ? `?${params.toString()}` : ""
  return api<AdmissionDashboardActivityResponse>(`/admission-dashboard/activity${suffix}`)
}