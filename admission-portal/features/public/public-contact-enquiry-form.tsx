"use client"

import { useState } from "react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { schoolApi } from "@/lib/api"

type FormState = {
  contactName: string
  contactEmail: string
  contactPhone: string
  subject: string
  message: string
}

const empty: FormState = {
  contactName: "",
  contactEmail: "",
  contactPhone: "",
  subject: "",
  message: "",
}

export function PublicContactEnquiryForm() {
  const [form, setForm] = useState<FormState>(empty)
  const [submitting, setSubmitting] = useState(false)
  const [referenceNumber, setReferenceNumber] = useState<string | null>(null)

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault()
    setSubmitting(true)
    try {
      const result = await schoolApi<{ referenceNumber: string; message: string }>("/admissions/public/contact", {
        method: "POST",
        body: JSON.stringify(form),
      })
      setReferenceNumber(result.referenceNumber)
      setForm(empty)
      toast.success(result.message)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not submit enquiry.")
    } finally {
      setSubmitting(false)
    }
  }

  if (referenceNumber) {
    return (
      <div className="space-y-2 text-sm">
        <p className="font-medium text-foreground">Thank you</p>
        <p className="text-muted-foreground">
          Your enquiry was received. Reference: <span className="text-foreground font-medium">{referenceNumber}</span>
        </p>
        <Button type="button" variant="outline" size="sm" onClick={() => setReferenceNumber(null)}>
          Submit another enquiry
        </Button>
      </div>
    )
  }

  return (
    <form className="grid gap-3" onSubmit={onSubmit}>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="public-name">Name</Label>
          <Input
            id="public-name"
            required
            value={form.contactName}
            onChange={(e) => setForm((f) => ({ ...f, contactName: e.target.value }))}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="public-email">Email</Label>
          <Input
            id="public-email"
            type="email"
            required
            value={form.contactEmail}
            onChange={(e) => setForm((f) => ({ ...f, contactEmail: e.target.value }))}
          />
        </div>
        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="public-phone">Phone</Label>
          <Input
            id="public-phone"
            required
            value={form.contactPhone}
            onChange={(e) => setForm((f) => ({ ...f, contactPhone: e.target.value }))}
          />
        </div>
        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="public-subject">Subject</Label>
          <Input
            id="public-subject"
            required
            value={form.subject}
            onChange={(e) => setForm((f) => ({ ...f, subject: e.target.value }))}
          />
        </div>
        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="public-message">Message</Label>
          <textarea
            id="public-message"
            required
            className="border-input min-h-28 w-full rounded-lg border bg-transparent px-2.5 py-2 text-sm"
            value={form.message}
            onChange={(e) => setForm((f) => ({ ...f, message: e.target.value }))}
          />
        </div>
      </div>
      <Button type="submit" disabled={submitting}>
        {submitting ? "Sending…" : "Send enquiry"}
      </Button>
    </form>
  )
}