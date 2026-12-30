"use client"

import { useRef, useState } from "react"
import { IconPaperclip, IconX } from "@tabler/icons-react"

import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import {
  createSupportTicket,
  uploadSupportTicketFile,
  type SupportTicketDetail,
} from "@/lib/support-tickets/api"
import { notifyApiFailure, notifySuccess } from "@/lib/notify"

const MAX_BYTES = 10 * 1024 * 1024
const ALLOWED_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
  "application/pdf",
  "text/plain",
])

function formatBytes(size: number) {
  if (size < 1024) return `${size} B`
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`
  return `${(size / (1024 * 1024)).toFixed(2)} MB`
}

export function CreateTicketDialog({
  open,
  onOpenChange,
  onCreated,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  onCreated: (detail: SupportTicketDetail, ticketNumber: string) => void
}) {
  const [subject, setSubject] = useState("")
  const [description, setDescription] = useState("")
  const [file, setFile] = useState<File | null>(null)
  const [uploadProgress, setUploadProgress] = useState<number | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  function reset() {
    setSubject("")
    setDescription("")
    setFile(null)
    setUploadProgress(null)
    setSubmitting(false)
  }

  function handleClose(next: boolean) {
    if (submitting) return
    if (!next) reset()
    onOpenChange(next)
  }

  function pickFile(next: File | null) {
    if (!next) {
      setFile(null)
      return
    }
    if (!ALLOWED_TYPES.has(next.type)) {
      notifyApiFailure(new Error("unsupported"), "Use PNG, JPG, WebP, PDF, or TXT files only.")
      return
    }
    if (next.size > MAX_BYTES) {
      notifyApiFailure(new Error("too large"), "Attachments must be 10 MB or smaller.")
      return
    }
    setFile(next)
  }

  async function submit() {
    const subjectText = subject.trim()
    const descriptionText = description.trim()
    if (subjectText.length < 3) {
      notifyApiFailure(new Error("validation"), "Subject must be at least 3 characters.")
      return
    }
    if (descriptionText.length < 3) {
      notifyApiFailure(new Error("validation"), "Description must be at least 3 characters.")
      return
    }
    setSubmitting(true)
    try {
      let attachmentUploadId: string | undefined
      let attachmentFileName: string | undefined
      if (file) {
        setUploadProgress(0)
        const uploaded = await uploadSupportTicketFile(file, (fraction) => setUploadProgress(fraction))
        attachmentUploadId = uploaded.uploadId
        attachmentFileName = uploaded.fileName
        setUploadProgress(1)
      }
      const res = await createSupportTicket({
        subject: subjectText,
        description: descriptionText,
        attachmentUploadId,
        attachmentFileName,
      })
      notifySuccess(`Ticket ${res.ticket.ticket.ticketNumber} was submitted.`)
      onCreated(res.ticket, res.ticket.ticket.ticketNumber)
      reset()
      onOpenChange(false)
    } catch (caught) {
      notifyApiFailure(caught, "Ticket could not be submitted.")
    } finally {
      setSubmitting(false)
      setUploadProgress(null)
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Create ticket</DialogTitle>
          <DialogDescription>
            Describe the issue for the MMK Platform team. You can attach one screenshot or document (optional).
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-4 py-2">
          <div className="flex flex-col gap-2">
            <Label htmlFor="ticket-subject">Subject</Label>
            <Input
              id="ticket-subject"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Briefly describe your issue"
              disabled={submitting}
            />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="ticket-description">Description</Label>
            <Textarea
              id="ticket-description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Explain the issue in detail. Include what you were trying to do, what happened, and any error message you received."
              rows={6}
              disabled={submitting}
            />
          </div>
          <div className="flex flex-col gap-2">
            <Label>Attachment (optional)</Label>
            <input
              ref={fileInputRef}
              type="file"
              className="hidden"
              accept=".png,.jpg,.jpeg,.webp,.pdf,.txt,image/png,image/jpeg,image/webp,application/pdf,text/plain"
              onChange={(e) => pickFile(e.target.files?.[0] ?? null)}
            />
            {file ? (
              <div className="flex items-start justify-between gap-2 rounded-md border p-3 text-sm">
                <div className="flex gap-2">
                  <IconPaperclip className="text-muted-foreground mt-0.5 size-4 shrink-0" />
                  <div>
                    <p className="font-medium">{file.name}</p>
                    <p className="text-muted-foreground text-xs">
                      {file.type || "Unknown type"} · {formatBytes(file.size)}
                    </p>
                    {uploadProgress !== null ? (
                      <div className="bg-muted mt-2 h-1.5 w-40 overflow-hidden rounded-full">
                        <div
                          className="bg-primary h-full transition-all"
                          style={{ width: `${Math.round(uploadProgress * 100)}%` }}
                        />
                      </div>
                    ) : null}
                  </div>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  disabled={submitting}
                  onClick={() => pickFile(null)}
                >
                  <IconX className="size-4" />
                  <span className="sr-only">Remove attachment</span>
                </Button>
              </div>
            ) : (
              <Button
                type="button"
                variant="outline"
                disabled={submitting}
                onClick={() => fileInputRef.current?.click()}
              >
                Choose file
              </Button>
            )}
          </div>
        </div>
        <DialogFooter>
          <Button type="button" variant="outline" disabled={submitting} onClick={() => handleClose(false)}>
            Cancel
          </Button>
          <Button type="button" disabled={submitting} onClick={() => void submit()}>
            {submitting ? "Submitting…" : "Submit ticket"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}