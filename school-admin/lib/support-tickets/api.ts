import { api } from "@/lib/api"

export type SupportTicketStatus =
  | "open"
  | "in_progress"
  | "waiting_for_school"
  | "resolved"
  | "closed"

export type SupportTicketSummary = {
  id: string
  ticketNumber: string
  subject: string
  status: SupportTicketStatus
  createdAt: string
  updatedAt: string
}

export type SupportTicketDetail = {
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
    createdAt: string
  }[]
}

export async function listSupportTickets(params: {
  page?: number
  pageSize?: number
  status?: SupportTicketStatus
  q?: string
}) {
  const search = new URLSearchParams()
  if (params.page) search.set("page", String(params.page))
  if (params.pageSize) search.set("pageSize", String(params.pageSize))
  if (params.status) search.set("status", params.status)
  if (params.q?.trim()) search.set("q", params.q.trim())
  return api<{
    tickets: SupportTicketSummary[]
    pagination: { page: number; pageSize: number; total: number; totalPages: number }
  }>(`/support-tickets?${search.toString()}`)
}

export async function getSupportTicket(id: string) {
  return api<SupportTicketDetail>(`/support-tickets/${id}`)
}

export async function createSupportTicket(body: {
  subject: string
  description: string
  attachmentUploadId?: string
  attachmentFileName?: string
}) {
  return api<{ ticket: SupportTicketDetail }>("/support-tickets", {
    method: "POST",
    body: JSON.stringify(body),
  })
}

export async function postSupportTicketMessage(ticketId: string, message: string) {
  return api<SupportTicketDetail>(`/support-tickets/${ticketId}/messages`, {
    method: "POST",
    body: JSON.stringify({ message }),
  })
}

export async function supportTicketUploadIntent(file: File) {
  return api<{
    uploadId: string
    uploadUrl: string
    headers: Record<string, string>
    expiresAt: string
    fileName: string
  }>("/support-tickets/uploads/intent", {
    method: "POST",
    body: JSON.stringify({
      contentType: file.type,
      contentLength: file.size,
      fileName: file.name,
    }),
  })
}

export async function supportTicketUploadComplete(uploadId: string, fileName: string) {
  return api<{ uploadId: string; fileName: string; mimeType: string; fileSize: string }>(
    "/support-tickets/uploads/complete",
    {
      method: "POST",
      body: JSON.stringify({ uploadId, fileName }),
    },
  )
}

export async function uploadSupportTicketFile(file: File, onProgress?: (fraction: number) => void) {
  const intent = await supportTicketUploadIntent(file)
  await new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    xhr.open("PUT", intent.uploadUrl)
    for (const [key, value] of Object.entries(intent.headers)) {
      xhr.setRequestHeader(key, value)
    }
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && onProgress) {
        onProgress(event.loaded / event.total)
      }
    }
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve()
      } else {
        reject(new Error("Upload failed."))
      }
    }
    xhr.onerror = () => reject(new Error("Upload failed."))
    xhr.send(file)
  })
  return supportTicketUploadComplete(intent.uploadId, file.name)
}

export async function downloadSupportTicketAttachment(ticketId: string) {
  return api<{ url: string; expiresAt: string; fileName: string; mimeType: string }>(
    `/support-tickets/${ticketId}/attachment/download`,
  )
}