"use client"

import { useCallback, useEffect, useState } from "react"

import { StatusBadge } from "@/components/status-badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import type { EmailSender, SentEmailSummary } from "@/lib/email/api"
import { fetchSenders, fetchSent, fetchSentDetail } from "@/lib/email/api"
import { formatDisplayDateTime } from "@/lib/format-display-date"
import { notifyApiFailure } from "@/lib/notify"

export function SentEmailsTable() {
  const [emails, setEmails] = useState<SentEmailSummary[]>([])
  const [senders, setSenders] = useState<EmailSender[]>([])
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [q, setQ] = useState("")
  const [senderId, setSenderId] = useState("")
  const [status, setStatus] = useState("")
  const [detailOpen, setDetailOpen] = useState(false)
  const [detail, setDetail] = useState<Record<string, unknown> | null>(null)

  const load = useCallback(async () => {
    try {
      const params = new URLSearchParams({ page: String(page), pageSize: "20" })
      if (q.trim()) {
        params.set("q", q.trim())
      }
      if (senderId) {
        params.set("senderId", senderId)
      }
      if (status) {
        params.set("status", status)
      }
      const data = await fetchSent(params)
      setEmails(data.emails)
      setTotalPages(data.pagination.totalPages)
    } catch (error) {
      notifyApiFailure(error, "Could not load emails")
    }
  }, [page, q, senderId, status])

  useEffect(() => {
    void fetchSenders(true)
      .then((res) => setSenders(res.senders))
      .catch((error) => notifyApiFailure(error, "Could not load senders"))
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  async function openDetail(id: string) {
    try {
      const { email } = await fetchSentDetail(id)
      setDetail(email)
      setDetailOpen(true)
    } catch (error) {
      notifyApiFailure(error, "Could not load emails")
    }
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-3 md:grid-cols-4">
        <div className="space-y-2">
          <Label htmlFor="sent-search">Search</Label>
          <Input
            id="sent-search"
            value={q}
            onChange={(e) => {
              setPage(1)
              setQ(e.target.value)
            }}
            placeholder="Recipient or subject"
          />
        </div>
        <div className="space-y-2">
          <Label>Sender</Label>
          <Select
            value={senderId || "all"}
            onValueChange={(v) => {
              setPage(1)
              if (v) {
                setSenderId(v === "all" ? "" : v)
              }
            }}
          >
            <SelectTrigger>
              <SelectValue placeholder="All senders" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All senders</SelectItem>
              {senders.map((s) => (
                <SelectItem key={s.id} value={s.id}>
                  {s.emailAddress}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label>Status</Label>
          <Select
            value={status || "all"}
            onValueChange={(v) => {
              setPage(1)
              if (v) {
                setStatus(v === "all" ? "" : v)
              }
            }}
          >
            <SelectTrigger>
              <SelectValue placeholder="All statuses" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All statuses</SelectItem>
              {["queued", "processing", "sent", "delivered", "failed", "bounced", "complained", "dead"].map(
                (s) => (
                  <SelectItem key={s} value={s}>
                    {s}
                  </SelectItem>
                ),
              )}
            </SelectContent>
          </Select>
        </div>
        <div className="flex items-end">
          <Button type="button" variant="outline" onClick={() => void load()}>
            Refresh
          </Button>
        </div>
      </div>

      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Date</TableHead>
            <TableHead>From</TableHead>
            <TableHead>To</TableHead>
            <TableHead>Subject</TableHead>
            <TableHead>Status</TableHead>
            <TableHead className="text-right">Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {emails.length === 0 ? (
            <TableRow>
              <TableCell colSpan={6} className="text-muted-foreground py-8 text-center">
                No sent emails yet.
              </TableCell>
            </TableRow>
          ) : (
            emails.map((row) => (
              <TableRow key={row.id}>
                <TableCell>{formatDisplayDateTime(row.date)}</TableCell>
                <TableCell className="max-w-[180px] truncate">{row.from}</TableCell>
                <TableCell className="max-w-[180px] truncate">{row.to.join(", ")}</TableCell>
                <TableCell className="max-w-[220px] truncate">{row.subject}</TableCell>
                <TableCell>
                  <StatusBadge value={row.status} />
                </TableCell>
                <TableCell className="text-right">
                  <Button type="button" size="sm" variant="outline" onClick={() => void openDetail(row.id)}>
                    View
                  </Button>
                </TableCell>
              </TableRow>
            ))
          )}
        </TableBody>
      </Table>

      <div className="flex items-center justify-between">
        <Button type="button" variant="outline" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
          Previous
        </Button>
        <span className="text-muted-foreground text-sm">
          Page {page} of {totalPages}
        </span>
        <Button
          type="button"
          variant="outline"
          disabled={page >= totalPages}
          onClick={() => setPage((p) => p + 1)}
        >
          Next
        </Button>
      </div>

      <Sheet open={detailOpen} onOpenChange={setDetailOpen}>
        <SheetContent className="w-full overflow-y-auto sm:max-w-xl">
          <SheetHeader>
            <SheetTitle>{String(detail?.subject ?? "Email detail")}</SheetTitle>
            <SheetDescription>Outgoing message and delivery events</SheetDescription>
          </SheetHeader>
          {detail ? (
            <div className="mt-6 space-y-4 text-sm">
              <p>
                <strong>Status:</strong> <StatusBadge value={String(detail.status ?? "")} />
              </p>
              {detail.deliveryDelayed ? (
                <p className="text-amber-600 dark:text-amber-400">Delivery delayed</p>
              ) : null}
              <p>
                <strong>Resend ID:</strong> {String(detail.resendEmailId ?? "—")}
              </p>
              <p>
                <strong>To:</strong> {Array.isArray(detail.to) ? detail.to.join(", ") : "—"}
              </p>
              <p>
                <strong>CC:</strong> {Array.isArray(detail.cc) ? detail.cc.join(", ") : "—"}
              </p>
              <p>
                <strong>BCC:</strong> {Array.isArray(detail.bcc) ? detail.bcc.join(", ") : "—"}
              </p>
              <div
                className="prose prose-sm dark:prose-invert max-w-none rounded-md border p-4"
                dangerouslySetInnerHTML={{ __html: String(detail.htmlBody ?? "") }}
              />
            </div>
          ) : null}
        </SheetContent>
      </Sheet>
    </div>
  )
}