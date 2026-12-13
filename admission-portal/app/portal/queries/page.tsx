"use client"

import { useEffect, useState } from "react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { schoolApi } from "@/lib/api"
import { StatusBadge } from "@/components/status-badge"

type Enquiry = {
  id: string
  referenceNumber: string
  subject: string
  status: string
  updatedAt: string
}

export default function QueriesPage() {
  const [items, setItems] = useState<Enquiry[]>([])
  const [form, setForm] = useState({ contactName: "", contactEmail: "", contactPhone: "", subject: "", message: "" })

  async function load() {
    const data = await schoolApi<{ items: Enquiry[] }>("/admissions/applicant/enquiries")
    setItems(data.items)
  }

  useEffect(() => {
    load().catch(() => setItems([]))
  }, [])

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
          {items.map((item) => (
            <div key={item.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3">
              <div>
                <p className="font-medium">{item.subject}</p>
                <p className="text-muted-foreground text-xs">{item.referenceNumber}</p>
              </div>
              <StatusBadge value={item.status} />
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  )
}