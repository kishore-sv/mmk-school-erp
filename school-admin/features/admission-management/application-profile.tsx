"use client"

import Link from "next/link"
import { useCallback, useEffect, useState } from "react"
import { IconArrowLeft, IconDownload } from "@tabler/icons-react"

import { ConfirmDialog } from "@/components/confirm-dialog"
import { ApplicationStatusBadge } from "@/features/admission-management/application-status-badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { useAuthorization } from "@/components/authorization-provider"
import {
  acceptApplication,
  addApplicationNote,
  getAdmissionApplication,
  getApplicationDocumentDownload,
  rejectApplication,
  reopenApplication,
  requestApplicationCorrections,
  startApplicationReview,
} from "@/lib/admissions/api"
import type { AdmissionApplicationDetail } from "@/lib/admissions/types"
import { canWritePage } from "@/lib/authorization"
import { formatDisplayDate, formatDisplayDateTime } from "@/lib/format-display-date"
import { notifyApiFailure, notifySuccess } from "@/lib/notify"

const CORRECTABLE_FIELDS = [
  { key: "applicantFirstName", label: "Student first name" },
  { key: "applicantLastName", label: "Student last name" },
  { key: "dateOfBirth", label: "Date of birth" },
  { key: "gender", label: "Gender" },
  { key: "addressLine1", label: "Address" },
  { key: "parentFirstName", label: "Parent first name" },
  { key: "parentLastName", label: "Parent last name" },
  { key: "parentEmail", label: "Parent email" },
  { key: "parentPhone", label: "Parent phone" },
  { key: "previousSchool", label: "Previous school" },
]

export function ApplicationProfile({ applicationId }: { applicationId: string }) {
  const { authorization } = useAuthorization()
  const canWrite = canWritePage(authorization, "admission.applications")

  const [detail, setDetail] = useState<AdmissionApplicationDetail | null>(null)
  const [loading, setLoading] = useState(true)
  const [noteBody, setNoteBody] = useState("")
  const [rejectOpen, setRejectOpen] = useState(false)
  const [rejectReason, setRejectReason] = useState("")
  const [acceptOpen, setAcceptOpen] = useState(false)
  const [correctionOpen, setCorrectionOpen] = useState(false)
  const [correctionFields, setCorrectionFields] = useState<string[]>([])
  const [correctionDocs, setCorrectionDocs] = useState<string[]>([])
  const [correctionInstructions, setCorrectionInstructions] = useState("")
  const [correctionDeadline, setCorrectionDeadline] = useState("")
  const [pending, setPending] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      setDetail(await getAdmissionApplication(applicationId))
    } catch (e) {
      notifyApiFailure(e, "Could not load application.")
    } finally {
      setLoading(false)
    }
  }, [applicationId])

  useEffect(() => {
    void load()
  }, [load])

  if (loading || !detail) {
    return <p className="text-muted-foreground text-sm">Loading application…</p>
  }

  const applicantName = [detail.applicantFirstName, detail.applicantLastName].filter(Boolean).join(" ")
  const version = detail.statusVersion

  const refreshAfter = async (fn: () => Promise<unknown>) => {
    setPending(true)
    try {
      const updated = (await fn()) as AdmissionApplicationDetail
      setDetail(updated)
      notifySuccess("Application updated.")
    } catch (e) {
      notifyApiFailure(e, "Action failed.")
      await load()
    } finally {
      setPending(false)
    }
  }

  return (
    <div className="flex min-w-0 flex-col gap-6">
      <div className="flex flex-wrap items-center gap-3">
        <Button variant="ghost" size="sm" nativeButton={false} render={<Link href="/admission-management/applications" />}>
          <IconArrowLeft className="size-4" />
          Back to applications
        </Button>
        <span className="font-mono text-sm">{detail.applicationNumber}</span>
        <ApplicationStatusBadge status={detail.status} />
        {detail.correctionOverdue ? (
          <span className="text-amber-800 text-xs font-medium dark:text-amber-200">Correction overdue</span>
        ) : null}
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-base">Student information</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-2 text-sm sm:grid-cols-2">
            <Info label="Name" value={applicantName} />
            <Info label="Date of birth" value={formatDisplayDate(detail.dateOfBirth)} />
            <Info label="Gender" value={detail.gender ?? "-"} />
            <Info label="Applied class" value={detail.gradeName ?? "-"} />
            <Info label="Academic year" value={detail.academicYearName ?? "-"} />
            <Info label="Address" value={detail.address ?? "-"} />
            <Info label="Previous school" value={detail.previousSchool ?? "-"} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Actions</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-2">
            {canWrite && detail.status === "submitted" ? (
              <Button
                type="button"
                variant="outline"
                disabled={pending}
                onClick={() =>
                  void refreshAfter(() => startApplicationReview(applicationId, version))
                }
              >
                Mark under review
              </Button>
            ) : null}
            {canWrite && ["submitted", "under_review", "correction_required"].includes(detail.status) ? (
              <>
                <Button type="button" disabled={pending} onClick={() => setAcceptOpen(true)}>
                  Accept
                </Button>
                <Button type="button" variant="outline" disabled={pending} onClick={() => setCorrectionOpen(true)}>
                  Request corrections
                </Button>
                <Button type="button" variant="destructive" disabled={pending} onClick={() => setRejectOpen(true)}>
                  Reject
                </Button>
              </>
            ) : null}
            {canWrite && detail.status === "rejected" ? (
              <Button
                type="button"
                variant="outline"
                disabled={pending}
                onClick={() => void refreshAfter(() => reopenApplication(applicationId, version))}
              >
                Reopen application
              </Button>
            ) : null}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Parent information</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-2 text-sm sm:grid-cols-2">
          <Info label="Parent name" value={detail.parentName ?? "-"} />
          <Info label="Email" value={detail.parentEmail ?? "-"} />
          <Info label="Phone" value={detail.parentPhone ?? "-"} />
          <Info
            label="Linked ERP parent"
            value={detail.parentProfile?.fullName ?? "Not linked"}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Payment</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-2 text-sm sm:grid-cols-2">
          <Info label="Status" value={detail.payment.status.replaceAll("_", " ")} />
          <Info
            label="Amount"
            value={
              detail.payment.amountPaise != null
                ? `₹${(detail.payment.amountPaise / 100).toFixed(2)}`
                : "-"
            }
          />
          <Info label="Transaction ref" value={detail.payment.transactionRef ?? "-"} />
          <Info label="Paid at" value={formatDisplayDateTime(detail.payment.paidAt)} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Documents</CardTitle>
        </CardHeader>
        <CardContent>
          {(detail.documents ?? []).length === 0 ? (
            <p className="text-muted-foreground text-sm">No documents uploaded.</p>
          ) : (
            <ul className="divide-y rounded-md border text-sm">
              {detail.documents?.map((doc) => (
                <li key={doc.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
                  <div>
                    <p className="font-medium">{doc.label}</p>
                    <p className="text-muted-foreground text-xs">
                      {doc.reviewStatus ?? "pending"} · {formatDisplayDateTime(doc.uploadedAt)}
                    </p>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      void getApplicationDocumentDownload(applicationId, doc.id).then((res) => {
                        window.open(res.url, "_blank", "noopener,noreferrer")
                      })
                    }
                  >
                    <IconDownload className="size-4" />
                    Download
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Timeline</CardTitle>
        </CardHeader>
        <CardContent>
          <ul className="space-y-3 text-sm">
            {detail.activity?.map((entry) => (
              <li key={entry.id} className="border-l-2 border-muted pl-3">
                <p>{entry.summary}</p>
                <p className="text-muted-foreground text-xs">
                  {formatDisplayDateTime(entry.createdAt)}
                  {entry.actorLabel ? ` · ${entry.actorLabel}` : ""}
                  {entry.visibility === "admin_only" ? " · Admin only" : ""}
                </p>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Internal notes</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <ul className="space-y-2 text-sm">
            {detail.internalNotes?.map((note) => (
              <li key={note.id} className="rounded-md border p-2">
                <p>{note.body}</p>
                <p className="text-muted-foreground text-xs">
                  {note.authorLabel} · {formatDisplayDateTime(note.createdAt)}
                </p>
              </li>
            ))}
          </ul>
          {canWrite ? (
            <div className="space-y-2">
              <Textarea rows={3} value={noteBody} onChange={(e) => setNoteBody(e.target.value)} />
              <Button
                type="button"
                disabled={pending || !noteBody.trim()}
                onClick={() =>
                  void (async () => {
                    setPending(true)
                    try {
                      await addApplicationNote(applicationId, noteBody.trim())
                      setNoteBody("")
                      notifySuccess("Note added.")
                      await load()
                    } catch (e) {
                      notifyApiFailure(e, "Could not add note.")
                    } finally {
                      setPending(false)
                    }
                  })()
                }
              >
                Add note
              </Button>
            </div>
          ) : null}
        </CardContent>
      </Card>

      <ConfirmDialog
        open={acceptOpen}
        onOpenChange={setAcceptOpen}
        title="Accept application?"
        description="The parent will be notified by email. The application will appear in the enrollment queue. No student record is created automatically."
        confirmLabel="Accept"
        destructive={false}
        pending={pending}
        onConfirm={() => {
          setAcceptOpen(false)
          void refreshAfter(() => acceptApplication(applicationId, version))
        }}
      />

      <ConfirmDialog
        open={rejectOpen}
        onOpenChange={setRejectOpen}
        title="Reject application?"
        description="The parent will be notified. You can reopen this application later if needed."
        confirmLabel="Reject"
        pending={pending}
        onConfirm={() => {
          setRejectOpen(false)
          void refreshAfter(() => rejectApplication(applicationId, version, rejectReason || undefined))
        }}
      />
      {rejectOpen ? (
        <div className="max-w-md space-y-2">
          <Label htmlFor="reject-reason">Reason (optional)</Label>
          <Textarea id="reject-reason" rows={2} value={rejectReason} onChange={(e) => setRejectReason(e.target.value)} />
        </div>
      ) : null}

      {correctionOpen ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Request corrections</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 text-sm">
            <div className="grid gap-2 sm:grid-cols-2">
              {CORRECTABLE_FIELDS.map((field) => (
                <label key={field.key} className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={correctionFields.includes(field.key)}
                    onChange={(e) =>
                      setCorrectionFields((prev) =>
                        e.target.checked ? [...prev, field.key] : prev.filter((k) => k !== field.key),
                      )
                    }
                  />
                  {field.label}
                </label>
              ))}
            </div>
            {(detail.documents ?? []).length > 0 ? (
              <div className="space-y-2">
                <p className="font-medium">Documents</p>
                {detail.documents?.map((doc) => (
                  <label key={doc.id} className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={correctionDocs.includes(doc.documentKey)}
                      onChange={(e) =>
                        setCorrectionDocs((prev) =>
                          e.target.checked
                            ? [...prev, doc.documentKey]
                            : prev.filter((k) => k !== doc.documentKey),
                        )
                      }
                    />
                    {doc.label}
                  </label>
                ))}
              </div>
            ) : null}
            <div className="space-y-1.5">
              <Label htmlFor="corr-instructions">Instructions</Label>
              <Textarea
                id="corr-instructions"
                rows={3}
                value={correctionInstructions}
                onChange={(e) => setCorrectionInstructions(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="corr-deadline">Correction deadline</Label>
              <Input
                id="corr-deadline"
                type="date"
                value={correctionDeadline}
                onChange={(e) => setCorrectionDeadline(e.target.value)}
              />
            </div>
            <Button
              type="button"
              disabled={pending || !correctionInstructions.trim()}
              onClick={() => {
                setCorrectionOpen(false)
                void refreshAfter(() =>
                  requestApplicationCorrections(applicationId, {
                    expectedStatusVersion: version,
                    fieldKeys: correctionFields,
                    documentKeys: correctionDocs,
                    instructions: correctionInstructions.trim(),
                    deadline: correctionDeadline || undefined,
                  }),
                )
              }}
            >
              Send correction request
            </Button>
          </CardContent>
        </Card>
      ) : null}
    </div>
  )
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-muted-foreground text-xs">{label}</p>
      <p className="break-words">{value}</p>
    </div>
  )
}
