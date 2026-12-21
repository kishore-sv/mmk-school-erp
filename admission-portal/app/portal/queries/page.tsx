"use client"

import { useCallback, useEffect, useState } from "react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { schoolApi } from "@/lib/api"
import { StatusBadge } from "@/components/status-badge"

type EnquiryListItem = {
  id: string
  referenceNumber: string
  subject: string
  status: string
  updatedAt: string
  lastAdminReplyPreview: string | null
  lastAdminReplyAt: string | null
}

type EnquiryMessage = {
  id: string
  authorKind: string
  body: string
  createdAt: string
}

type EnquiryDetail = EnquiryListItem & {
  messages: EnquiryMessage[]
}

function formatWhen(iso: string) {
  try {
    return new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(new Date(iso))
  } catch {
    return iso
  }
}

function senderLabel(kind: string) {
  if (kind === "admin") return "School"
  if (kind === "applicant") return "You"
  return "School"
}

export default function QueriesPage() {
  const [items, setItems] = useState<EnquiryListItem[]>([])
  const [expandedId, setExpandedId] = useState<string | null>(null)
  const [detailById, setDetailById] = useState<Record<string, EnquiryDetail>>({})
  const [loadingDetailId, setLoadingDetailId] = useState<string | null>(null)
  const [form, setForm] = useState({ contactName: "", contactEmail: "", contactPhone: "", subject: "", message: "" })

  const load = useCallback(async () => {
    const data = await schoolApi<{ items: EnquiryListItem[] }>("/admissions/applicant/enquiries")
    setItems(data.items)
  }, [])

  useEffect(() => {
    load().catch(() => setItems([]))
  }, [load])

  async function loadDetail(enquiryId: string) {
    if (detailById[enquiryId]) {
      return
    }
    setLoadingDetailId(enquiryId)
    try {
      const detail = await schoolApi<EnquiryDetail>(`/admissions/applicant/enquiries/${enquiryId}`)
      setDetailById((current) => ({ ...current, [enquiryId]: detail }))
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not load query details.")
    } finally {
      setLoadingDetailId(null)
    }
  }

  async function toggleExpanded(enquiryId: string) {
    if (expandedId === enquiryId) {
      setExpandedId(null)
      return
    }
    setExpandedId(enquiryId)
    await loadDetail(enquiryId)
  }

  async function createQuery(event: React.FormEvent) {
    event.preventDefault()
    try {
      await schoolApi("/admissions/applicant/enquiries", { method: "POST", body: JSON.stringify(form) })
      toast.success("Query submitted.")
      setForm({ contactName: "", contactEmail: "", contactPhone: "", subject: "", message: "" })
      await load()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not submit query.")
    }
  }

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold tracking-tight">Queries</h1>
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Ask the school</CardTitle>
        </CardHeader>
        <CardContent>
          <form className="grid gap-3 md:grid-cols-2" onSubmit={createQuery}>
            <div className="space-y-2">
              <Label htmlFor="name">Name</Label>
              <Input id="name" required value={form.contactName} onChange={(e) => setForm((f) => ({ ...f, contactName: e.target.value }))} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input id="email" type="email" required value={form.contactEmail} onChange={(e) => setForm((f) => ({ ...f, contactEmail: e.target.value }))} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="phone">Phone</Label>
              <Input id="phone" value={form.contactPhone} onChange={(e) => setForm((f) => ({ ...f, contactPhone: e.target.value }))} />
            </div>
            <div className="space-y-2 md:col-span-2">
              <Label htmlFor="subject">Subject</Label>
              <Input id="subject" required value={form.subject} onChange={(e) => setForm((f) => ({ ...f, subject: e.target.value }))} />
            </div>
            <div className="space-y-2 md:col-span-2">
              <Label htmlFor="message">Message</Label>
              <textarea
                id="message"
                required
                className="border-input min-h-28 w-full rounded-lg border bg-transparent px-2.5 py-2 text-sm"
                value={form.message}
                onChange={(e) => setForm((f) => ({ ...f, message: e.target.value }))}
              />
            </div>
            <div className="md:col-span-2">
              <Button type="submit">Submit query</Button>
            </div>
          </form>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Your queries</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {items.length === 0 ? <p className="text-muted-foreground text-sm">No queries yet.</p> : null}
          {items.map((item) => {
            const expanded = expandedId === item.id
            const detail = detailById[item.id]
            const preview = item.lastAdminReplyPreview
            return (
              <div key={item.id} className="rounded-lg border">
                <div className="flex flex-wrap items-start justify-between gap-2 p-3">
                  <button
                    type="button"
                    className="min-w-0 flex-1 text-left"
                    onClick={() => void toggleExpanded(item.id)}
                  >
                    <p className="font-medium">{item.subject}</p>
                    <p className="text-muted-foreground text-xs">{item.referenceNumber}</p>
                    {preview ? (
                      <p className="text-muted-foreground mt-2 line-clamp-2 text-sm">
                        <span className="text-foreground font-medium">School reply: </span>
                        {preview}
                      </p>
                    ) : item.status === "resolved" ? (
                      <p className="text-muted-foreground mt-2 text-sm">Resolved — open to view the conversation.</p>
                    ) : null}
                  </button>
                  <div className="flex shrink-0 flex-col items-end gap-2">
                    <StatusBadge value={item.status} />
                    <Button type="button" variant="link" size="sm" className="h-auto px-0" onClick={() => void toggleExpanded(item.id)}>
                      {expanded ? "Hide" : "View thread"}
                    </Button>
                  </div>
                </div>
                {expanded ? (
                  <div className="border-t px-3 pb-3 pt-2">
                    {loadingDetailId === item.id && !detail ? (
                      <p className="text-muted-foreground text-sm">Loading conversation…</p>
                    ) : null}
                    {detail ? (
                      <ul className="space-y-2">
                        {detail.messages.map((msg) => (
                          <li
                            key={msg.id}
                            className={
                              msg.authorKind === "admin"
                                ? "bg-muted/60 rounded-md border p-2"
                                : "rounded-md border p-2"
                            }
                          >
                            <p className="text-muted-foreground text-xs font-medium">{senderLabel(msg.authorKind)}</p>
                            <p className="mt-1 whitespace-pre-wrap text-sm">{msg.body}</p>
                            <p className="text-muted-foreground mt-1 text-xs">{formatWhen(msg.createdAt)}</p>
                          </li>
                        ))}
                      </ul>
                    ) : null}
                  </div>
                ) : null}
              </div>
            )
          })}
        </CardContent>
      </Card>
    </div>
  )
}