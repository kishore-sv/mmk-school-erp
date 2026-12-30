import { api } from "@/lib/api"

export type SupportTicketStatus =
  | "open"
  | "in_progress"
  | "waiting_for_school"
  | "resolved"
  | "closed"

export type PlatformTicketSummary = {
  id: string
  ticketNumber: string
  schoolId: string
  schoolName: string
  schoolCode: string
  subject: string
  status: SupportTicketStatus
  submittedByName: string
  submittedByEmail: string
  createdAt: string
  updatedAt: string
}

export type PlatformTicketDetail = {
  ticket: {
    id: string
    ticketNumber: string
    subject: string
    description: string
    status: SupportTicketStatus
    createdAt: string
    updatedAt: string
    resolvedAt: string | null
    closedAt: string | null
  }
  school: {
    id: string
    name: string
    schoolCode: string
    email: string | null
    phone: string | null
  } | null
  submittedBy: { id: string; name: string; email: string } | null
  attachment: {
    id: string
    originalFilename: string
    mimeType: string
    fileSize: string
  } | null
  history: {
    id: string
    action: string
    actorRole: string
    previousValue: string | null
    newValue: string | null
    createdAt: string
  }[]
  messages: {
    id: string
    senderRole: string
    message: string
    visibility: "public" | "internal"
    createdAt: string
  }[]
}

export async function listPlatformSupportTickets(params: Record<string, string | undefined>) {
  const search = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    if (value) search.set(key, value)
  }
  return api<{
    tickets: PlatformTicketSummary[]
    statusCounts: Record<SupportTicketStatus, number>
    pagination: { page: number; pageSize: number; total: number; totalPages: number }
  }>(`/support-tickets?${search.toString()}`)
}

export async function listTicketSchools() {
  return api<{ schools: { id: string; name: string; schoolCode: string }[] }>("/support-tickets/schools")
}

export async function getPlatformSupportTicket(id: string) {
  return api<PlatformTicketDetail>(`/support-tickets/${id}`)
}

export async function updatePlatformTicketStatus(id: string, status: SupportTicketStatus) {
  return api<PlatformTicketDetail>(`/support-tickets/${id}/status`, {
    method: "PATCH",
    body: JSON.stringify({ status }),
  })
}

export async function postPlatformTicketMessage(
  id: string,
  message: string,
  visibility: "public" | "internal",
) {
  return api<PlatformTicketDetail>(`/support-tickets/${id}/messages`, {
    method: "POST",
    body: JSON.stringify({ message, visibility }),
  })
}

export async function downloadPlatformTicketAttachment(id: string) {
  return api<{ url: string; expiresAt: string; fileName: string; mimeType: string }>(
    `/support-tickets/${id}/attachment/download`,
  )
}