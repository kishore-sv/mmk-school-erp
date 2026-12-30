"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import { IconPaperclip, IconSend, IconX } from "@tabler/icons-react"

import { ConfirmDialog } from "@/components/confirm-dialog"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { EmailAddressChips } from "@/features/communication/email-address-chips"
import { RichTextEditor } from "@/features/communication/rich-text-editor"
import type { EmailSender } from "@/lib/email/api"
import {
  fetchSenders,
  saveDraft,
  sendComposedEmail,
  updateDraft,
  uploadEmailAttachment,
} from "@/lib/email/api"
import { notifyApiFailure, notifySuccess } from "@/lib/notify"
import { cn } from "@/lib/utils"

type AttachmentRow = {
  uploadId: string
  fileName: string
  mimeType: string
  fileSize: number
  progress?: number
}

type Props = {
  onSent: () => void
  onOpenAddSender: () => void
  refreshToken: number
  resetToken: number
  onBack?: () => void
  showBack?: boolean
}

function ComposerRow({
  label,
  children,
  className,
}: {
  label: string
  children: React.ReactNode
  className?: string
}) {
  return (
    <div className={cn("flex gap-2 border-b py-1.5", className)}>
      <span className="text-muted-foreground w-16 shrink-0 pt-2 text-sm font-medium">{label}</span>
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  )
}

const EMPTY_BODY = "<p></p>"

function isComposerDirty(state: {
  to: string[]
  cc: string[]
  bcc: string[]
  subject: string
  htmlBody: string
  attachments: AttachmentRow[]
}) {
  return (
    state.to.length > 0 ||
    state.cc.length > 0 ||
    state.bcc.length > 0 ||
    state.subject.trim().length > 0 ||
    (state.htmlBody.trim() !== "" && state.htmlBody.trim() !== EMPTY_BODY) ||
    state.attachments.length > 0
  )
}

export function EmailComposer({
  onSent,
  onOpenAddSender,
  refreshToken,
  resetToken,
  onBack,
  showBack,
}: Props) {
  const [senders, setSenders] = useState<EmailSender[]>([])
  const [senderId, setSenderId] = useState("")
  const [to, setTo] = useState<string[]>([])
  const [cc, setCc] = useState<string[]>([])
  const [bcc, setBcc] = useState<string[]>([])
  const [showCc, setShowCc] = useState(false)
  const [showBcc, setShowBcc] = useState(false)
  const [showReplyTo, setShowReplyTo] = useState(false)
  const [replyTo, setReplyTo] = useState("")
  const [replyOverride, setReplyOverride] = useState(false)
  const [subject, setSubject] = useState("")
  const [htmlBody, setHtmlBody] = useState(EMPTY_BODY)
  const [attachments, setAttachments] = useState<AttachmentRow[]>([])
  const [sending, setSending] = useState(false)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [discardOpen, setDiscardOpen] = useState(false)
  const [previewOpen, setPreviewOpen] = useState(false)
  const [draftId, setDraftId] = useState<string | undefined>()

  function resetForm() {
    setTo([])
    setCc([])
    setBcc([])
    setShowCc(false)
    setShowBcc(false)
    setShowReplyTo(false)
    setSubject("")
    setHtmlBody(EMPTY_BODY)
    setAttachments([])
    setDraftId(undefined)
    setReplyOverride(false)
    const def = senders.find((r) => r.isDefault) ?? senders[0]
    if (def) {
      setSenderId(def.id)
      setReplyTo(def.replyTo ?? "")
    }
  }

  const loadSenders = useCallback(async () => {
    try {
      const { senders: rows } = await fetchSenders(false)
      setSenders(rows)
      if (!senderId) {
        const def = rows.find((r) => r.isDefault) ?? rows[0]
        if (def) {
          setSenderId(def.id)
          setReplyTo(def.replyTo ?? "")
        }
      }
    } catch (error) {
      notifyApiFailure(error, "Could not load senders")
    }
  }, [senderId])

  useEffect(() => {
    void loadSenders()
  }, [loadSenders, refreshToken])

  useEffect(() => {
    setTo([])
    setCc([])
    setBcc([])
    setShowCc(false)
    setShowBcc(false)
    setShowReplyTo(false)
    setSubject("")
    setHtmlBody(EMPTY_BODY)
    setAttachments([])
    setDraftId(undefined)
    setReplyOverride(false)
  }, [resetToken])

  const selectedSender = useMemo(
    () => senders.find((s) => s.id === senderId) ?? null,
    [senders, senderId],
  )

  useEffect(() => {
    if (selectedSender && !replyOverride) {
      setReplyTo(selectedSender.replyTo ?? "")
    }
  }, [selectedSender, replyOverride])

  const dirty = isComposerDirty({ to, cc, bcc, subject, htmlBody, attachments })

  async function onPickFiles(files: FileList | null) {
    if (!files?.length) {
      return
    }
    for (const file of Array.from(files)) {
      const tempId = `pending-${file.name}-${file.size}`
      setAttachments((prev) => [
        ...prev,
        { uploadId: tempId, fileName: file.name, mimeType: file.type, fileSize: file.size, progress: 0 },
      ])
      try {
        const completed = await uploadEmailAttachment(file, (pct) => {
          setAttachments((prev) =>
            prev.map((a) => (a.uploadId === tempId ? { ...a, progress: pct } : a)),
          )
        })
        setAttachments((prev) =>
          prev.map((a) =>
            a.uploadId === tempId
              ? {
                  uploadId: completed.uploadId,
                  fileName: completed.fileName,
                  mimeType: completed.mimeType,
                  fileSize: completed.fileSize,
                  progress: 100,
                }
              : a,
          ),
        )
      } catch (error) {
        setAttachments((prev) => prev.filter((a) => a.uploadId !== tempId))
        notifyApiFailure(error, "Upload failed")
      }
    }
  }

  async function handleSaveDraft() {
    try {
      const payload = {
        senderId: senderId || null,
        to,
        cc,
        bcc,
        replyTo: replyTo.trim() || null,
        subject,
        htmlBody,
        attachmentUploadIds: attachments.map((a) => a.uploadId).filter((id) => !id.startsWith("pending-")),
      }
      const { draft } = draftId ? await updateDraft(draftId, payload) : await saveDraft(payload)
      setDraftId(draft.id)
      notifySuccess("Draft saved.")
    } catch (error) {
      notifyApiFailure(error, "Could not save draft")
    }
  }

  async function handleSend() {
    if (!senderId || to.length === 0 || !subject.trim() || !htmlBody.trim()) {
      notifyApiFailure(
        new Error("Complete From, To, subject, and message before sending."),
        "Cannot send",
      )
      return
    }
    setSending(true)
    try {
      const key = crypto.randomUUID()
      await sendComposedEmail(
        {
          senderId,
          to,
          cc: cc.length ? cc : undefined,
          bcc: bcc.length ? bcc : undefined,
          replyTo: replyTo.trim() || null,
          subject: subject.trim(),
          htmlBody,
          attachmentUploadIds: attachments.map((a) => a.uploadId),
          draftId,
        },
        key,
      )
      notifySuccess("Email queued successfully.")
      resetForm()
      onSent()
    } catch (error) {
      notifyApiFailure(error, "Send failed")
    } finally {
      setSending(false)
      setConfirmOpen(false)
    }
  }

  function requestDiscard() {
    if (dirty) {
      setDiscardOpen(true)
    } else {
      resetForm()
      onBack?.()
    }
  }

  return (
    <div className="flex h-full min-h-0 flex-1 flex-col overflow-hidden">
      <div className="flex shrink-0 items-center gap-2 border-b px-4 py-3">
        {showBack ? (
          <Button type="button" variant="ghost" size="sm" onClick={requestDiscard}>
            Back
          </Button>
        ) : null}
        <h2 className="text-lg font-semibold">New Message</h2>
        <div className="ml-auto flex gap-1">
          <Button type="button" size="sm" variant="ghost" onClick={() => requestDiscard()} title="Reset">
            <IconX className="size-4" />
            <span className="sr-only">Reset</span>
          </Button>
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4">
        <ComposerRow label="From">
          <div className="flex items-center gap-2">
            <select
              id="email-from"
              value={senderId}
              onChange={(e) => setSenderId(e.target.value)}
              className="border-input bg-background h-9 min-w-0 flex-1 rounded-md border px-2 text-sm"
            >
              <option value="" disabled>
                Select sender
              </option>
              {senders.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.displayName} — {s.emailAddress}
                </option>
              ))}
            </select>
            <Button type="button" variant="link" className="h-auto shrink-0 px-0 text-xs" onClick={onOpenAddSender}>
              Add sender
            </Button>
          </div>
        </ComposerRow>

        <ComposerRow label="To">
          <EmailAddressChips
            id="email-to"
            label="To"
            hideLabel
            values={to}
            onChange={setTo}
            placeholder="recipient@example.com"
          />
        </ComposerRow>

        {showCc ? (
          <ComposerRow label="Cc">
            <EmailAddressChips id="email-cc" label="CC" hideLabel values={cc} onChange={setCc} />
          </ComposerRow>
        ) : (
          <div className="flex gap-2 border-b py-1">
            <span className="w-16 shrink-0" />
            <Button
              type="button"
              variant="link"
              className="h-auto px-0 text-xs"
              onClick={() => setShowCc(true)}
            >
              Add Cc
            </Button>
            {!showBcc ? (
              <Button
                type="button"
                variant="link"
                className="h-auto px-0 text-xs"
                onClick={() => setShowBcc(true)}
              >
                Add Bcc
              </Button>
            ) : null}
            {!showReplyTo ? (
              <Button
                type="button"
                variant="link"
                className="h-auto px-0 text-xs"
                onClick={() => setShowReplyTo(true)}
              >
                Add Reply-To
              </Button>
            ) : null}
          </div>
        )}

        {showBcc ? (
          <ComposerRow label="Bcc">
            <EmailAddressChips id="email-bcc" label="BCC" hideLabel values={bcc} onChange={setBcc} />
          </ComposerRow>
        ) : null}

        <ComposerRow label="Subject">
          <Input
            id="email-subject"
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder="Add a subject"
            className="h-9 border-0 shadow-none focus-visible:ring-0"
          />
        </ComposerRow>

        {showReplyTo ? (
          <ComposerRow label="Reply-To">
            <div className="flex items-center gap-2">
              <Input
                id="email-reply"
                value={replyTo}
                disabled={!replyOverride && Boolean(selectedSender?.replyTo)}
                onChange={(e) => {
                  setReplyOverride(true)
                  setReplyTo(e.target.value)
                }}
                className="h-9 flex-1 border-0 shadow-none focus-visible:ring-0"
              />
              <Button
                type="button"
                variant="link"
                className="h-auto shrink-0 px-0 text-xs"
                onClick={() => setReplyOverride((v) => !v)}
              >
                {replyOverride ? "Use default" : "Override"}
              </Button>
            </div>
          </ComposerRow>
        ) : null}

        {showCc && !showBcc ? (
          <div className="flex gap-2 border-b py-1">
            <span className="w-16 shrink-0" />
            <Button
              type="button"
              variant="link"
              className="h-auto px-0 text-xs"
              onClick={() => setShowBcc(true)}
            >
              Add Bcc
            </Button>
          </div>
        ) : null}

        <div className="border-b py-2">
          <RichTextEditor value={htmlBody} onChange={setHtmlBody} editorMinHeightClass="min-h-[10rem]" />
        </div>

        <div className="space-y-2 py-3">
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => document.getElementById("email-attachment-input")?.click()}
            >
              <IconPaperclip className="size-4" />
              Attach
            </Button>
            <input
              id="email-attachment-input"
              type="file"
              className="sr-only"
              multiple
              onChange={(e) => void onPickFiles(e.target.files)}
            />
          </div>
          <div
            className="border-input hidden rounded-md border border-dashed p-4 sm:block"
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault()
              void onPickFiles(e.dataTransfer.files)
            }}
          >
            <p className="text-muted-foreground text-center text-xs">Drop files to attach</p>
          </div>
          {attachments.length > 0 ? (
            <ul className="space-y-1 text-sm">
              {attachments.map((file) => (
                <li key={file.uploadId} className="flex items-center justify-between gap-2 rounded-md border px-2 py-1.5">
                  <span className="truncate">
                    {file.fileName}{" "}
                    <span className="text-muted-foreground">({Math.round(file.fileSize / 1024)} KB)</span>
                  </span>
                  <div className="flex shrink-0 items-center gap-2">
                    {file.progress !== undefined && file.progress < 100 ? (
                      <span className="text-muted-foreground text-xs">{file.progress}%</span>
                    ) : null}
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => setAttachments((prev) => prev.filter((a) => a.uploadId !== file.uploadId))}
                    >
                      Remove
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      </div>

      <div className="flex shrink-0 flex-wrap gap-2 border-t bg-background px-4 py-3">
        <Button type="button" disabled={sending} onClick={() => setConfirmOpen(true)}>
          <IconSend className="size-4" />
          Send Email
        </Button>
        <Button type="button" variant="outline" onClick={() => void handleSaveDraft()}>
          Save Draft
        </Button>
        <Button type="button" variant="outline" onClick={() => requestDiscard()}>
          Discard
        </Button>
        <Button type="button" variant="ghost" size="sm" className="ml-auto" onClick={() => setPreviewOpen(true)}>
          Preview
        </Button>
      </div>

      <Dialog open={previewOpen} onOpenChange={setPreviewOpen}>
        <DialogContent className="max-h-[85vh] max-w-2xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Preview</DialogTitle>
          </DialogHeader>
          <div className="prose prose-sm dark:prose-invert max-w-none" dangerouslySetInnerHTML={{ __html: htmlBody }} />
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title="Send this email?"
        description={`From: ${selectedSender ? `${selectedSender.displayName} <${selectedSender.emailAddress}>` : "—"}. To: ${to.join(", ") || "—"}. CC: ${cc.join(", ") || "—"}. Subject: ${subject || "—"}. Attachments: ${attachments.length}.`}
        confirmLabel="Send Email"
        destructive={false}
        pending={sending}
        onConfirm={() => void handleSend()}
      />

      <ConfirmDialog
        open={discardOpen}
        onOpenChange={setDiscardOpen}
        title="Discard this message?"
        description="Unsaved changes to this draft will be lost."
        confirmLabel="Discard"
        destructive
        onConfirm={() => {
          resetForm()
          setDiscardOpen(false)
          onBack?.()
        }}
      />
    </div>
  )
}