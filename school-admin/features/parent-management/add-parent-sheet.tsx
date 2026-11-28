"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { useRouter } from "next/navigation"

import { Button } from "@/components/ui/button"
import { FieldDescription, FieldLegend, FieldSet } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { api } from "@/lib/api"
import { schoolPortalUsernameExample } from "@/lib/portal-account-hints"
import { notifyApiFailure, notifyError, notifySuccess } from "@/lib/notify"
import { IconPlus, IconSearch, IconTrash } from "@tabler/icons-react"

import type { LinkedStudentInput, ParentDraftPayload, RelationshipType, StudentSearchHit } from "./parent-types"
import { relationshipLabels } from "./parent-types"

type DraftRecord = {
  id: string
  payload: ParentDraftPayload
  updatedAt: string
  expiresAt: string
}

type ParentForm = {
  fullName: string
  dateOfBirth: string
  gender: string
  phone: string
  phoneAlt: string
  email: string
  occupation: string
  addressLine1: string
  addressLine2: string
  city: string
  state: string
  postalCode: string
  country: string
  linkedStudents: LinkedStudentInput[]
  enablePortalAccount: boolean
  photoUploadId: string | null
  photoPreviewUrl: string | null
}

const emptyLink = (): LinkedStudentInput => ({
  studentId: "",
  relationshipType: "father",
  isPrimary: true,
  isEmergencyContact: false,
})

const emptyForm = (country = "India"): ParentForm => ({
  fullName: "",
  dateOfBirth: "",
  gender: "",
  phone: "",
  phoneAlt: "",
  email: "",
  occupation: "",
  addressLine1: "",
  addressLine2: "",
  city: "",
  state: "",
  postalCode: "",
  country,
  linkedStudents: [emptyLink()],
  enablePortalAccount: true,
  photoUploadId: null,
  photoPreviewUrl: null,
})

function formFromDraft(payload: ParentDraftPayload, defaults: ParentForm): ParentForm {
  const links = Array.isArray(payload.linkedStudents)
    ? (payload.linkedStudents as LinkedStudentInput[]).map((link, index) => ({
        studentId: link.studentId ?? "",
        relationshipType: (link.relationshipType as RelationshipType) ?? "guardian",
        isPrimary: link.isPrimary ?? index === 0,
        isEmergencyContact: link.isEmergencyContact ?? false,
      }))
    : defaults.linkedStudents
  const legacyName = [
    payload.firstName as string | undefined,
    payload.middleName as string | undefined,
    payload.lastName as string | undefined,
  ]
    .filter(Boolean)
    .join(" ")
    .trim()
  const fullName =
    (typeof payload.fullName === "string" && payload.fullName.trim()) || legacyName || defaults.fullName
  return {
    ...defaults,
    fullName,
    dateOfBirth: (payload.dateOfBirth as string) ?? defaults.dateOfBirth,
    gender: (payload.gender as string) ?? defaults.gender,
    phone: (payload.phone as string) ?? defaults.phone,
    phoneAlt: (payload.phoneAlt as string) ?? defaults.phoneAlt,
    email: (payload.email as string) ?? defaults.email,
    occupation: (payload.occupation as string) ?? defaults.occupation,
    addressLine1: (payload.addressLine1 as string) ?? defaults.addressLine1,
    addressLine2: (payload.addressLine2 as string) ?? defaults.addressLine2,
    city: (payload.city as string) ?? defaults.city,
    state: (payload.state as string) ?? defaults.state,
    postalCode: (payload.postalCode as string) ?? defaults.postalCode,
    country: (payload.country as string) ?? defaults.country,
    linkedStudents: links.length > 0 ? links : defaults.linkedStudents,
    enablePortalAccount: (payload.enablePortalAccount as boolean) ?? defaults.enablePortalAccount,
    photoUploadId: (payload.photoUploadId as string) ?? defaults.photoUploadId,
    photoPreviewUrl: defaults.photoPreviewUrl,
  }
}

function formToDraftPayload(form: ParentForm): ParentDraftPayload {
  const { photoPreviewUrl: _preview, ...rest } = form
  return {
    ...rest,
    gender: rest.gender || undefined,
    photoUploadId: rest.photoUploadId ?? undefined,
    linkedStudents: form.linkedStudents.filter((l) => l.studentId),
  }
}

function formToCreateBody(form: ParentForm, draftId: string | null) {
  const links = form.linkedStudents.filter((l) => l.studentId)
  return {
    fullName: form.fullName.trim(),
    dateOfBirth: form.dateOfBirth || undefined,
    gender: form.gender || undefined,
    photoUploadId: form.photoUploadId ?? undefined,
    phone: form.phone.trim(),
    phoneAlt: form.phoneAlt.trim() || undefined,
    email: form.email.trim() || undefined,
    occupation: form.occupation.trim() || undefined,
    addressLine1: form.addressLine1.trim() || undefined,
    addressLine2: form.addressLine2.trim() || undefined,
    city: form.city.trim() || undefined,
    state: form.state.trim() || undefined,
    postalCode: form.postalCode.trim() || undefined,
    country: form.country.trim() || undefined,
    linkedStudents: links,
    enablePortalAccount: form.enablePortalAccount,
    draftId: draftId ?? undefined,
    clientSubmitKey: crypto.randomUUID(),
  }
}

export function AddParentSheet({
  open,
  onOpenChange,
  onCreated,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  onCreated?: () => void
}) {
  const router = useRouter()
  const [schoolCode, setSchoolCode] = useState<string | null>(null)
  const [form, setForm] = useState<ParentForm>(emptyForm())
  const [draftId, setDraftId] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [searchByLink, setSearchByLink] = useState<Record<number, string>>({})
  const [hitsByLink, setHitsByLink] = useState<Record<number, StudentSearchHit[]>>({})
  const [searchingLink, setSearchingLink] = useState<number | null>(null)
  const skipAutosave = useRef(true)
  const uploadPending = useRef(false)

  const hasLinkedStudent = form.linkedStudents.some((link) => link.studentId.trim().length > 0)
  const portalUsernameExample = schoolPortalUsernameExample(schoolCode)

  const loadDraft = useCallback(async () => {
    const result = await api<{ draft: DraftRecord }>("/parents/drafts/current")
    setDraftId(result.draft.id)
    setForm(formFromDraft(result.draft.payload, emptyForm()))
    skipAutosave.current = true
    setTimeout(() => {
      skipAutosave.current = false
    }, 0)
  }, [])

  useEffect(() => {
    if (!open) {
      return
    }
    let cancelled = false
    void (async () => {
      setLoading(true)
      try {
        const profile = await api<{ school: { schoolCode: string } }>("/profile").catch(() => ({
          school: { schoolCode: "" },
        }))
        if (!cancelled) {
          setSchoolCode(profile.school.schoolCode || null)
        }
        await loadDraft()
      } catch (caught) {
        if (!cancelled) {
          notifyApiFailure(caught, "Parent draft could not be loaded")
        }
      } finally {
        if (!cancelled) {
          setLoading(false)
        }
      }
    })()
    return () => {
      cancelled = true
    }
  }, [open, loadDraft])

  useEffect(() => {
    if (!open || !draftId || skipAutosave.current) {
      return
    }
    const handle = window.setTimeout(() => {
      void api<{ draft: DraftRecord }>(`/parents/drafts/${draftId}`, {
        method: "PATCH",
        body: JSON.stringify({ payload: formToDraftPayload(form) }),
      }).catch(() => undefined)
    }, 600)
    return () => window.clearTimeout(handle)
  }, [form, draftId, open])

  function patch<K extends keyof ParentForm>(key: K, value: ParentForm[K]) {
    setForm((current) => ({ ...current, [key]: value }))
  }

  function patchLink(index: number, fields: Partial<LinkedStudentInput>) {
    setForm((current) => ({
      ...current,
      linkedStudents: current.linkedStudents.map((row, i) => (i === index ? { ...row, ...fields } : row)),
    }))
  }

  async function searchStudents(index: number) {
    const query = searchByLink[index]?.trim()
    if (!query) {
      return
    }
    setSearchingLink(index)
    try {
      const result = await api<{ students: StudentSearchHit[] }>(
        `/parents/student-search?${new URLSearchParams({ q: query }).toString()}`,
      )
      setHitsByLink((current) => ({ ...current, [index]: result.students }))
    } catch (caught) {
      notifyApiFailure(caught, "Students could not be searched")
    } finally {
      setSearchingLink(null)
    }
  }

  async function uploadPhoto(file: File | undefined) {
    if (!file || uploadPending.current) {
      return
    }
    const allowed = ["image/png", "image/jpeg", "image/webp"]
    if (!allowed.includes(file.type)) {
      notifyError("Photo not uploaded", "Use PNG, JPEG, or WebP.")
      return
    }
    if (file.size > 2_000_000) {
      notifyError("Photo not uploaded", "Choose an image under 2 MB.")
      return
    }
    uploadPending.current = true
    try {
      const started = await api<{
        uploadId: string
        presigned: { url: string; headers?: Record<string, string> } | null
        multipart: boolean
      }>("/parents/photo-uploads", {
        method: "POST",
        body: JSON.stringify({ contentType: file.type, contentLength: file.size }),
      })
      if (!started.presigned || started.multipart) {
        notifyError("Photo not uploaded", "Choose a smaller image.")
        return
      }
      const uploaded = await fetch(started.presigned.url, {
        method: "PUT",
        headers: started.presigned.headers,
        body: file,
      })
      if (!uploaded.ok) {
        notifyError("Photo not uploaded", "The file could not be saved.")
        return
      }
      await api(`/parents/photo-uploads/${started.uploadId}/complete`, { method: "POST", body: "{}" })
      const preview = URL.createObjectURL(file)
      setForm((current) => ({
        ...current,
        photoUploadId: started.uploadId,
        photoPreviewUrl: preview,
      }))
      notifySuccess("Photo uploaded")
    } catch (caught) {
      notifyApiFailure(caught, "Photo was not uploaded")
    } finally {
      uploadPending.current = false
    }
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    setSubmitting(true)
    try {
      const result = await api<{ parent: { id: string } }>("/parents", {
        method: "POST",
        body: JSON.stringify(formToCreateBody(form, draftId)),
      })
      notifySuccess("Parent created")
      onOpenChange(false)
      onCreated?.()
      router.push(`/parent-management/directory/${result.parent.id}`)
    } catch (caught) {
      notifyApiFailure(caught, "Parent was not created")
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Sheet
      open={open}
      disablePointerDismissal
      onOpenChange={(next) => {
        if (next) {
          onOpenChange(true)
        }
      }}
    >
      <SheetContent side="right" showCloseButton={false} className="w-full gap-0 sm:max-w-lg lg:max-w-3xl">
        <SheetHeader className="border-b px-6 py-4">
          <SheetTitle>Add parent</SheetTitle>
          <SheetDescription>
            Create a parent or guardian profile and link at least one student. Changes are saved as a draft while you
            work.
          </SheetDescription>
        </SheetHeader>

        <form className="flex min-h-0 flex-1 flex-col" onSubmit={(event) => void submit(event)}>
          <div className="flex-1 overflow-y-auto px-6 py-6">
            {loading ? (
              <p className="text-sm text-muted-foreground">Loading form…</p>
            ) : (
              <div className="flex flex-col gap-8">
                <FieldSet>
                  <FieldLegend variant="legend">Parent / guardian</FieldLegend>
                  <div className="grid gap-4 md:grid-cols-2">
                    <TextField
                      label="Full name"
                      value={form.fullName}
                      onChange={(v) => patch("fullName", v)}
                      className="md:col-span-2"
                      required
                    />
                    <TextField label="Date of birth" type="date" value={form.dateOfBirth} onChange={(v) => patch("dateOfBirth", v)} />
                    <SelectField
                      label="Gender"
                      value={form.gender}
                      onChange={(v) => patch("gender", v)}
                      options={{
                        "": "Not specified",
                        female: "Female",
                        male: "Male",
                        other: "Other",
                        prefer_not_to_say: "Prefer not to say",
                      }}
                    />
                    <TextField label="Phone" value={form.phone} onChange={(v) => patch("phone", v)} required />
                    <TextField label="Alternate phone" value={form.phoneAlt} onChange={(v) => patch("phoneAlt", v)} />
                    <TextField label="Email" value={form.email} onChange={(v) => patch("email", v)} />
                    <TextField label="Occupation" value={form.occupation} onChange={(v) => patch("occupation", v)} />
                  </div>
                  <PhotoField previewUrl={form.photoPreviewUrl} onFile={(file) => void uploadPhoto(file)} />
                </FieldSet>

                <FieldSet>
                  <FieldLegend variant="legend">Address (optional)</FieldLegend>
                  <div className="grid gap-4 md:grid-cols-2">
                    <TextField label="Line 1" value={form.addressLine1} onChange={(v) => patch("addressLine1", v)} className="md:col-span-2" />
                    <TextField label="Line 2" value={form.addressLine2} onChange={(v) => patch("addressLine2", v)} className="md:col-span-2" />
                    <TextField label="City" value={form.city} onChange={(v) => patch("city", v)} />
                    <TextField label="State" value={form.state} onChange={(v) => patch("state", v)} />
                    <TextField label="Postal code" value={form.postalCode} onChange={(v) => patch("postalCode", v)} />
                    <TextField label="Country" value={form.country} onChange={(v) => patch("country", v)} />
                  </div>
                </FieldSet>

                <FieldSet>
                  <FieldLegend variant="legend">Linked students</FieldLegend>
                  <p className="text-xs text-muted-foreground">
                    At least one student link is required. Mark one as primary when applicable.
                  </p>
                  {form.linkedStudents.map((link, index) => {
                    const hits = hitsByLink[index] ?? []
                    const selected = hits.find((hit) => hit.id === link.studentId)
                    return (
                      <div key={`link-${index}`} className="mb-4 rounded-lg border p-4">
                        <p className="mb-3 text-sm font-medium">Student link {index + 1}</p>
                        <div className="grid gap-4 md:grid-cols-2">
                          <div className="md:col-span-2 flex flex-col gap-2">
                            <Label htmlFor={`student-search-${index}`}>
                              Search student
                              {index === 0 ? <RequiredMark /> : null}
                            </Label>
                            <div className="flex gap-2">
                              <Input
                                id={`student-search-${index}`}
                                placeholder="Name, student no., roll…"
                                value={searchByLink[index] ?? ""}
                                onChange={(event) =>
                                  setSearchByLink((current) => ({ ...current, [index]: event.target.value }))
                                }
                              />
                              <Button
                                type="button"
                                variant="secondary"
                                disabled={searchingLink === index}
                                onClick={() => void searchStudents(index)}
                              >
                                <IconSearch className="size-4" />
                                Search
                              </Button>
                            </div>
                            {hits.length > 0 ? (
                              <ul className="max-h-40 overflow-y-auto rounded-md border text-sm">
                                {hits.map((hit) => (
                                  <li key={hit.id}>
                                    <button
                                      type="button"
                                      className="hover:bg-muted flex w-full flex-col px-3 py-2 text-left"
                                      onClick={() => patchLink(index, { studentId: hit.id })}
                                    >
                                      <span className="font-medium">{hit.displayName}</span>
                                      <span className="text-muted-foreground text-xs">
                                        {hit.studentNumber} · Roll {hit.rollNumber} · {hit.gradeName} {hit.sectionName}
                                      </span>
                                    </button>
                                  </li>
                                ))}
                              </ul>
                            ) : null}
                            {selected ? (
                              <p className="text-sm text-muted-foreground">
                                Selected: {selected.displayName} ({selected.studentNumber})
                              </p>
                            ) : link.studentId ? (
                              <p className="text-sm text-muted-foreground">Student selected.</p>
                            ) : null}
                          </div>
                          <SelectField
                            label="Relationship"
                            value={link.relationshipType}
                            onChange={(v) => patchLink(index, { relationshipType: v as RelationshipType })}
                            options={relationshipLabels}
                            required
                          />
                          <div className="flex flex-col gap-2 text-sm md:col-span-2">
                            <label className="flex items-center gap-2">
                              <input
                                type="checkbox"
                                checked={link.isPrimary}
                                onChange={(event) => patchLink(index, { isPrimary: event.target.checked })}
                              />
                              Primary guardian
                            </label>
                            <label className="flex items-center gap-2">
                              <input
                                type="checkbox"
                                checked={link.isEmergencyContact}
                                onChange={(event) => patchLink(index, { isEmergencyContact: event.target.checked })}
                              />
                              Emergency contact
                            </label>
                          </div>
                          {form.linkedStudents.length > 1 ? (
                            <div className="md:col-span-2">
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                onClick={() =>
                                  patch(
                                    "linkedStudents",
                                    form.linkedStudents.filter((_, i) => i !== index),
                                  )
                                }
                              >
                                <IconTrash className="size-4" />
                                Remove link
                              </Button>
                            </div>
                          ) : null}
                        </div>
                      </div>
                    )
                  })}
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      patch("linkedStudents", [
                        ...form.linkedStudents,
                        { ...emptyLink(), isPrimary: false, isEmergencyContact: false },
                      ])
                    }
                  >
                    <IconPlus data-icon="inline-start" />
                    Add student link
                  </Button>
                </FieldSet>

                <FieldSet>
                  <FieldLegend variant="legend">Portal account</FieldLegend>
                  <label className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={form.enablePortalAccount}
                      onChange={(event) => patch("enablePortalAccount", event.target.checked)}
                    />
                    Create a parent portal account after save
                  </label>
                  {form.enablePortalAccount ? (
                    <div className="mt-2 space-y-1 rounded-md border bg-muted/40 px-3 py-2 text-sm">
                      <p>
                        Username:{" "}
                        <span className="font-medium text-foreground">{portalUsernameExample}</span>
                        <span className="text-muted-foreground"> (assigned when saved)</span>
                      </p>
                      <FieldDescription>
                        One parent account covers every linked child. Initial password: date of birth of the first linked
                        child at save time, as DDMMYYYY. Linking more children later does not change the password. The
                        password is temporary and must be changed on first login.
                      </FieldDescription>
                      {!hasLinkedStudent ? (
                        <p className="text-destructive text-xs">Link at least one student, or the account cannot be provisioned.</p>
                      ) : null}
                    </div>
                  ) : null}
                </FieldSet>
              </div>
            )}
          </div>

          <SheetFooter className="flex-row justify-end gap-2 border-t px-6 py-4">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={submitting}>
              Cancel
            </Button>
            <Button type="submit" disabled={loading || submitting}>
              {submitting ? "Creating…" : "Create parent"}
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  )
}

function TextField({
  label,
  value,
  onChange,
  required,
  type = "text",
  className,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  required?: boolean
  type?: string
  className?: string
}) {
  const id = label.replace(/\s+/g, "-").toLowerCase()
  return (
    <div className={className}>
      <Label htmlFor={id}>
        {label}
        {required ? <RequiredMark /> : null}
      </Label>
      <Input id={id} type={type} value={value} required={required} onChange={(event) => onChange(event.target.value)} />
    </div>
  )
}

function SelectField({
  label,
  value,
  onChange,
  options,
  required,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  options: Record<string, string>
  required?: boolean
}) {
  const id = label.replace(/\s+/g, "-").toLowerCase()
  return (
    <div>
      <Label htmlFor={id}>
        {label}
        {required ? <RequiredMark /> : null}
      </Label>
      <select
        id={id}
        className="border-input bg-background h-9 w-full rounded-md border px-3 text-sm"
        value={value}
        required={required}
        onChange={(event) => onChange(event.target.value)}
      >
        {Object.entries(options).map(([key, text]) => (
          <option key={key || "none"} value={key}>
            {text}
          </option>
        ))}
      </select>
    </div>
  )
}

function RequiredMark() {
  return (
    <span className="text-destructive ml-0.5" aria-hidden>
      *
    </span>
  )
}

function PhotoField({ previewUrl, onFile }: { previewUrl: string | null; onFile: (file: File | undefined) => void }) {
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor="parent-photo">Photo</Label>
      {previewUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={previewUrl} alt="" className="size-24 rounded-md object-cover" />
      ) : null}
      <Input
        id="parent-photo"
        type="file"
        accept="image/png,image/jpeg,image/webp"
        onChange={(event) => onFile(event.target.files?.[0])}
      />
    </div>
  )
}