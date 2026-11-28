"use client"

import Link from "next/link"
import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { useRouter } from "next/navigation"

import { Button } from "@/components/ui/button"
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible"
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
import { cn } from "cn"
import { api } from "@/lib/api"
import { academicYearSelectRecord } from "@/lib/academic-year-select-label"
import { dobPasswordExample, schoolPortalUsernameExample } from "@/lib/portal-account-hints"
import { notifyApiFailure, notifyError, notifySuccess } from "@/lib/notify"
import { IconChevronDown, IconPlus, IconTrash } from "@tabler/icons-react"

import {
  sectionSelectLabel,
  type AcademicYear,
  type DraftPayload,
  type Grade,
  type GuardianInput,
  type GuardianRow,
  type Section,
  type StudentDetail,
} from "./student-types"

type DraftRecord = {
  id: string
  payload: DraftPayload
  updatedAt: string
  expiresAt: string
}

type StudentForm = {
  admissionNumber: string
  firstName: string
  middleName: string
  lastName: string
  dateOfBirth: string
  gender: string
  bloodGroup: string
  nationality: string
  motherTongue: string
  previousSchool: string
  internalNotes: string
  addressLine1: string
  addressLine2: string
  city: string
  state: string
  postalCode: string
  country: string
  casteCategory: string
  casteSubcategory: string
  community: string
  academicYearId: string
  gradeId: string
  sectionId: string
  rollNumber: string
  enablePortalAccount: boolean
  photoUploadId: string | null
  photoPreviewUrl: string | null
  guardians: GuardianInput[]
}

const emptyGuardian = (): GuardianInput => ({
  fullName: "",
  relationshipType: "father",
  phone: "",
  phoneAlt: "",
  email: "",
  occupation: "",
  isPrimary: true,
  isEmergencyContact: false,
})

const emptyForm = (yearId = "", country = "India"): StudentForm => ({
  admissionNumber: "",
  firstName: "",
  middleName: "",
  lastName: "",
  dateOfBirth: "",
  gender: "",
  bloodGroup: "",
  nationality: "",
  motherTongue: "",
  previousSchool: "",
  internalNotes: "",
  addressLine1: "",
  addressLine2: "",
  city: "",
  state: "",
  postalCode: "",
  country,
  casteCategory: "",
  casteSubcategory: "",
  community: "",
  academicYearId: yearId,
  gradeId: "",
  sectionId: "",
  rollNumber: "",
  enablePortalAccount: true,
  photoUploadId: null,
  photoPreviewUrl: null,
  guardians: [emptyGuardian()],
})

function formFromDraft(payload: DraftPayload, defaults: StudentForm): StudentForm {
  const guardians = Array.isArray(payload.guardians)
    ? (payload.guardians as Partial<GuardianInput>[]).map((g, index) => ({
        fullName: g.fullName ?? "",
        relationshipType: (g.relationshipType as GuardianInput["relationshipType"]) ?? "guardian",
        phone: g.phone ?? "",
        phoneAlt: g.phoneAlt ?? "",
        email: g.email ?? "",
        occupation: g.occupation ?? "",
        isPrimary: g.isPrimary ?? index === 0,
        isEmergencyContact: g.isEmergencyContact ?? false,
      }))
    : defaults.guardians
  return {
    ...defaults,
    admissionNumber: (payload.admissionNumber as string) ?? defaults.admissionNumber,
    firstName: (payload.firstName as string) ?? defaults.firstName,
    middleName: (payload.middleName as string) ?? defaults.middleName,
    lastName: (payload.lastName as string) ?? defaults.lastName,
    dateOfBirth: (payload.dateOfBirth as string) ?? defaults.dateOfBirth,
    gender: (payload.gender as string) ?? defaults.gender,
    bloodGroup: (payload.bloodGroup as string) ?? defaults.bloodGroup,
    nationality: (payload.nationality as string) ?? defaults.nationality,
    motherTongue: (payload.motherTongue as string) ?? defaults.motherTongue,
    previousSchool: (payload.previousSchool as string) ?? defaults.previousSchool,
    internalNotes: (payload.internalNotes as string) ?? defaults.internalNotes,
    addressLine1: (payload.addressLine1 as string) ?? defaults.addressLine1,
    addressLine2: (payload.addressLine2 as string) ?? defaults.addressLine2,
    city: (payload.city as string) ?? defaults.city,
    state: (payload.state as string) ?? defaults.state,
    postalCode: (payload.postalCode as string) ?? defaults.postalCode,
    country: (payload.country as string) ?? defaults.country,
    casteCategory: (payload.casteCategory as string) ?? defaults.casteCategory,
    casteSubcategory: (payload.casteSubcategory as string) ?? defaults.casteSubcategory,
    community: (payload.community as string) ?? defaults.community,
    academicYearId: (payload.academicYearId as string) ?? defaults.academicYearId,
    gradeId: (payload.gradeId as string) ?? defaults.gradeId,
    sectionId: (payload.sectionId as string) ?? defaults.sectionId,
    rollNumber: (payload.rollNumber as string) ?? defaults.rollNumber,
    enablePortalAccount: (payload.enablePortalAccount as boolean) ?? defaults.enablePortalAccount,
    photoUploadId: (payload.photoUploadId as string) ?? defaults.photoUploadId,
    photoPreviewUrl: defaults.photoPreviewUrl,
    guardians: guardians.length > 0 ? guardians : defaults.guardians,
  }
}

function formToDraftPayload(form: StudentForm): DraftPayload {
  const { photoPreviewUrl: _preview, ...rest } = form
  return {
    ...rest,
    guardians: form.guardians.map(({ ...g }) => g),
    gender: rest.gender || undefined,
    photoUploadId: rest.photoUploadId ?? undefined,
  }
}

function formToCreateBody(form: StudentForm, draftId: string | null) {
  return {
    admissionNumber: form.admissionNumber.trim() || undefined,
    firstName: form.firstName.trim(),
    middleName: form.middleName.trim() || undefined,
    lastName: form.lastName.trim(),
    dateOfBirth: form.dateOfBirth,
    gender: form.gender || undefined,
    bloodGroup: form.bloodGroup.trim() || undefined,
    photoUploadId: form.photoUploadId ?? undefined,
    nationality: form.nationality.trim() || undefined,
    motherTongue: form.motherTongue.trim() || undefined,
    previousSchool: form.previousSchool.trim() || undefined,
    internalNotes: form.internalNotes.trim() || undefined,
    addressLine1: form.addressLine1.trim(),
    addressLine2: form.addressLine2.trim() || undefined,
    city: form.city.trim(),
    state: form.state.trim(),
    postalCode: form.postalCode.trim(),
    country: form.country.trim(),
    casteCategory: form.casteCategory.trim() || undefined,
    casteSubcategory: form.casteSubcategory.trim() || undefined,
    community: form.community.trim() || undefined,
    academicYearId: form.academicYearId,
    gradeId: form.gradeId,
    sectionId: form.sectionId,
    rollNumber: form.rollNumber.trim(),
    enablePortalAccount: form.enablePortalAccount,
    guardians: form.guardians.map((g) => ({
      fullName: g.fullName.trim(),
      relationshipType: g.relationshipType,
      phone: g.phone.trim(),
      phoneAlt: g.phoneAlt.trim() || undefined,
      email: g.email.trim() || undefined,
      occupation: g.occupation.trim() || undefined,
      isPrimary: g.isPrimary,
      isEmergencyContact: g.isEmergencyContact,
    })),
    draftId: draftId ?? undefined,
    clientSubmitKey: crypto.randomUUID(),
  }
}

function formFromStudent(
  student: StudentDetail,
  guardians: GuardianRow[],
  defaults: StudentForm,
): StudentForm {
  const activeGuardians = guardians.filter((g) => g.status === "active")
  return {
    ...defaults,
    admissionNumber: student.admissionNumber ?? "",
    firstName: student.firstName,
    middleName: student.middleName ?? "",
    lastName: student.lastName,
    dateOfBirth: student.dateOfBirth,
    gender: student.gender ?? "",
    bloodGroup: student.bloodGroup ?? "",
    nationality: student.nationality ?? "",
    motherTongue: student.motherTongue ?? "",
    previousSchool: student.previousSchool ?? "",
    internalNotes: student.internalNotes ?? "",
    addressLine1: student.address.line1,
    addressLine2: student.address.line2 ?? "",
    city: student.address.city,
    state: student.address.state,
    postalCode: student.address.postalCode,
    country: student.address.country,
    casteCategory: student.sensitive?.casteCategory ?? "",
    casteSubcategory: student.sensitive?.casteSubcategory ?? "",
    community: student.sensitive?.community ?? "",
    academicYearId: student.placement?.academicYearId ?? defaults.academicYearId,
    gradeId: student.placement?.gradeId ?? "",
    sectionId: student.placement?.sectionId ?? "",
    rollNumber: student.placement?.rollNumber ?? "",
    enablePortalAccount: false,
    photoUploadId: null,
    photoPreviewUrl: student.photoUrl,
    guardians:
      activeGuardians.length > 0
        ? activeGuardians.map((g) => ({
            fullName: g.fullName,
            relationshipType: g.relationshipType,
            phone: g.phone,
            phoneAlt: g.phoneAlt ?? "",
            email: g.email ?? "",
            occupation: g.occupation ?? "",
            isPrimary: g.isPrimary,
            isEmergencyContact: g.isEmergencyContact,
            linkParentProfileId: g.parentProfileId,
            relationshipId: g.id,
          }))
        : defaults.guardians,
  }
}

function formToUpdateBody(form: StudentForm) {
  return {
    admissionNumber: form.admissionNumber.trim() || null,
    firstName: form.firstName.trim(),
    middleName: form.middleName.trim() || null,
    lastName: form.lastName.trim(),
    dateOfBirth: form.dateOfBirth,
    gender: form.gender ? form.gender : null,
    bloodGroup: form.bloodGroup.trim() || null,
    ...(form.photoUploadId ? { photoUploadId: form.photoUploadId } : {}),
    nationality: form.nationality.trim() || null,
    motherTongue: form.motherTongue.trim() || null,
    previousSchool: form.previousSchool.trim() || null,
    internalNotes: form.internalNotes.trim() || null,
    addressLine1: form.addressLine1.trim(),
    addressLine2: form.addressLine2.trim() || null,
    city: form.city.trim(),
    state: form.state.trim(),
    postalCode: form.postalCode.trim(),
    country: form.country.trim(),
    casteCategory: form.casteCategory.trim() || null,
    casteSubcategory: form.casteSubcategory.trim() || null,
    community: form.community.trim() || null,
    academicYearId: form.academicYearId,
    gradeId: form.gradeId,
    sectionId: form.sectionId,
    rollNumber: form.rollNumber.trim(),
    guardians: form.guardians.map((g) => ({
      fullName: g.fullName.trim(),
      relationshipType: g.relationshipType,
      phone: g.phone.trim(),
      phoneAlt: g.phoneAlt.trim() || undefined,
      email: g.email.trim() || undefined,
      occupation: g.occupation.trim() || undefined,
      isPrimary: g.isPrimary,
      isEmergencyContact: g.isEmergencyContact,
      linkParentProfileId: g.linkParentProfileId,
      relationshipId: g.relationshipId,
    })),
  }
}

export function AddStudentSheet({
  open,
  onOpenChange,
  onCreated,
  mode = "create",
  studentId,
  onUpdated,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  onCreated?: () => void
  mode?: "create" | "edit"
  studentId?: string
  onUpdated?: () => void
}) {
  const router = useRouter()
  const [years, setYears] = useState<AcademicYear[]>([])
  const [grades, setGrades] = useState<Grade[]>([])
  const [sections, setSections] = useState<Section[]>([])
  const [schoolCode, setSchoolCode] = useState<string | null>(null)
  const [form, setForm] = useState<StudentForm>(emptyForm())
  const [draftId, setDraftId] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const skipAutosave = useRef(true)
  const uploadPending = useRef(false)

  const isEdit = mode === "edit" && Boolean(studentId)

  const activeYear = useMemo(() => years.find((y) => y.status === "active"), [years])
  const filteredSections = useMemo(
    () => sections.filter((s) => (!form.gradeId ? true : s.gradeId === form.gradeId)),
    [sections, form.gradeId],
  )
  const sectionsForSelectedGrade = useMemo(
    () => (form.gradeId ? filteredSections : []),
    [filteredSections, form.gradeId],
  )
  const sectionRequired = sectionsForSelectedGrade.length > 0

  const portalUsernameExample = schoolPortalUsernameExample(schoolCode)
  const portalPasswordExample = dobPasswordExample(form.dateOfBirth)

  const loadLookups = useCallback(async () => {
    const [yearsResult, gradesResult, profileResult] = await Promise.all([
      api<{ academicYears: AcademicYear[] }>("/academic-years"),
      api<{ grades: Grade[] }>("/grades"),
      api<{ school: { schoolCode: string } }>("/profile").catch(() => ({ school: { schoolCode: "" } })),
    ])
    setSchoolCode(profileResult.school.schoolCode || null)
    setYears(yearsResult.academicYears)
    setGrades(gradesResult.grades)
    const year = yearsResult.academicYears.find((y) => y.status === "active")
    if (year) {
      const sectionResult = await api<{ sections: Section[] }>(
        `/sections?academicYearId=${encodeURIComponent(year.id)}`,
      )
      setSections(sectionResult.sections)
    }
    return year
  }, [])

  const loadDraft = useCallback(async (yearId: string) => {
    const result = await api<{ draft: DraftRecord }>("/students/drafts/current")
    setDraftId(result.draft.id)
    setForm(formFromDraft(result.draft.payload, emptyForm(yearId)))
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
        const year = await loadLookups()
        if (cancelled) return
        const yearId = year?.id ?? ""
        if (isEdit && studentId) {
          const result = await api<{
            student: StudentDetail
            guardians: GuardianRow[]
          }>(`/students/${studentId}`)
          if (cancelled) return
          skipAutosave.current = true
          setDraftId(null)
          setForm(formFromStudent(result.student, result.guardians, emptyForm(yearId, "India")))
          const enrollmentYearId = result.student.placement?.academicYearId ?? yearId
          if (enrollmentYearId) {
            const sectionResult = await api<{ sections: Section[] }>(
              `/sections?academicYearId=${encodeURIComponent(enrollmentYearId)}`,
            )
            if (!cancelled) {
              setSections(sectionResult.sections)
            }
          }
        } else {
          setForm((current) => ({ ...current, academicYearId: yearId || current.academicYearId }))
          await loadDraft(yearId)
        }
      } catch (caught) {
        notifyApiFailure(
          caught,
          isEdit ? "Student details could not be loaded" : "Student draft could not be loaded",
        )
      } finally {
        if (!cancelled) {
          setLoading(false)
        }
      }
    })()
    return () => {
      cancelled = true
    }
  }, [open, isEdit, loadDraft, loadLookups, studentId])

  useEffect(() => {
    if (!open || !form.academicYearId) {
      return
    }
    void api<{ sections: Section[] }>(`/sections?academicYearId=${encodeURIComponent(form.academicYearId)}`)
      .then((result) => setSections(result.sections))
      .catch(() => undefined)
  }, [open, form.academicYearId])

  useEffect(() => {
    if (!form.sectionId || !form.gradeId) {
      return
    }
    const stillValid = sectionsForSelectedGrade.some((section) => section.id === form.sectionId)
    if (!stillValid) {
      setForm((current) => ({ ...current, sectionId: "" }))
    }
  }, [form.gradeId, form.sectionId, sectionsForSelectedGrade])

  useEffect(() => {
    if (!open || isEdit || !draftId || skipAutosave.current) {
      return
    }
    const handle = window.setTimeout(() => {
      void api<{ draft: DraftRecord }>(`/students/drafts/${draftId}`, {
        method: "PATCH",
        body: JSON.stringify({ payload: formToDraftPayload(form) }),
      }).catch(() => undefined)
    }, 600)
    return () => window.clearTimeout(handle)
  }, [form, draftId, open, isEdit])

  function patch<K extends keyof StudentForm>(key: K, value: StudentForm[K]) {
    setForm((current) => ({ ...current, [key]: value }))
  }

  function patchGuardian(index: number, patchFields: Partial<GuardianInput>) {
    setForm((current) => ({
      ...current,
      guardians: current.guardians.map((row, i) => (i === index ? { ...row, ...patchFields } : row)),
    }))
  }

  function addGuardian() {
    setForm((current) => ({
      ...current,
      guardians: [...current.guardians, { ...emptyGuardian(), isPrimary: false }],
    }))
  }

  function removeGuardian(index: number) {
    setForm((current) => {
      if (current.guardians.length <= 1) {
        return current
      }
      const next = current.guardians.filter((_, i) => i !== index)
      if (!next.some((g) => g.isPrimary)) {
        next[0] = { ...next[0]!, isPrimary: true }
      }
      return { ...current, guardians: next }
    })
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
      }>("/students/photo-uploads", {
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
      await api(`/students/photo-uploads/${started.uploadId}/complete`, { method: "POST", body: "{}" })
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
    if (form.gradeId && !sectionRequired) {
      notifyError(
        "Section required for enrollment",
        "This class has no sections for the selected academic year. Add a section under Academic Management → Classes and sections, then return here.",
      )
      return
    }
    if (sectionRequired && !form.sectionId.trim()) {
      notifyError("Section required", "Choose a section for the selected class.")
      return
    }
    setSubmitting(true)
    try {
      if (isEdit && studentId) {
        await api(`/students/${studentId}`, {
          method: "PATCH",
          body: JSON.stringify(formToUpdateBody(form)),
        })
        notifySuccess("Student updated")
        onOpenChange(false)
        onUpdated?.()
      } else {
        const result = await api<{ student: { id: string } }>("/students", {
          method: "POST",
          body: JSON.stringify(formToCreateBody(form, draftId)),
        })
        notifySuccess("Student created")
        onOpenChange(false)
        onCreated?.()
        router.push(`/student-management/directory/${result.student.id}`)
      }
    } catch (caught) {
      notifyApiFailure(caught, isEdit ? "Student was not updated" : "Student was not created")
    } finally {
      setSubmitting(false)
    }
  }

  function closeExplicit() {
    onOpenChange(false)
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
          <SheetTitle>{isEdit ? "Edit student" : "Add student"}</SheetTitle>
          <SheetDescription>
            {isEdit
              ? "Update this student's profile, placement, and parent/guardian contacts."
              : `Register a new student for ${activeYear?.name ?? "the active academic year"}. Changes are saved as a draft while you work.`}
          </SheetDescription>
        </SheetHeader>

        <form className="flex min-h-0 flex-1 flex-col" onSubmit={(event) => void submit(event)}>
          <div className="flex-1 overflow-y-auto px-6 py-6">
            {loading ? (
              <p className="text-sm text-muted-foreground">Loading form…</p>
            ) : (
              <div className="flex flex-col gap-8">
                <FieldSet>
                  <FieldLegend variant="legend">Student information</FieldLegend>
                  <div className="grid gap-4 md:grid-cols-2">
                    <TextField label="First name" value={form.firstName} onChange={(v) => patch("firstName", v)} required />
                    <TextField label="Middle name" value={form.middleName} onChange={(v) => patch("middleName", v)} />
                    <TextField label="Last name" value={form.lastName} onChange={(v) => patch("lastName", v)} required />
                    <TextField
                      label="Date of birth"
                      type="date"
                      value={form.dateOfBirth}
                      onChange={(v) => patch("dateOfBirth", v)}
                      required
                    />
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
                    <TextField label="Blood group" value={form.bloodGroup} onChange={(v) => patch("bloodGroup", v)} />
                    <TextField
                      label="Admission number"
                      value={form.admissionNumber}
                      onChange={(v) => patch("admissionNumber", v)}
                    />
                    <TextField label="Nationality" value={form.nationality} onChange={(v) => patch("nationality", v)} />
                    <TextField label="Mother tongue" value={form.motherTongue} onChange={(v) => patch("motherTongue", v)} />
                    <TextField
                      label="Previous school"
                      value={form.previousSchool}
                      onChange={(v) => patch("previousSchool", v)}
                    />
                    <FormField className="md:col-span-2">
                      <Label className="mb-2 block">Photo</Label>
                      <div className="flex flex-wrap items-center gap-3">
                        {form.photoPreviewUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={form.photoPreviewUrl}
                            alt=""
                            className="size-16 rounded-full border object-cover"
                          />
                        ) : null}
                        <Input
                          type="file"
                          accept="image/png,image/jpeg,image/webp"
                          onChange={(event) => void uploadPhoto(event.target.files?.[0])}
                          className="max-w-xs"
                        />
                      </div>
                    </FormField>
                  </div>
                </FieldSet>

                <FieldSet>
                  <FieldLegend variant="legend">Academic placement</FieldLegend>
                  <div className="grid gap-4 md:grid-cols-2">
                    <SelectField
                      label="Academic year"
                      value={form.academicYearId}
                      onChange={(v) => patch("academicYearId", v)}
                      options={academicYearSelectRecord(years)}
                      required
                    />
                    <SelectField
                      label="Grade"
                      value={form.gradeId}
                      onChange={(v) => setForm((current) => ({ ...current, gradeId: v, sectionId: "" }))}
                      options={{ "": "Select grade", ...Object.fromEntries(grades.map((g) => [g.id, g.name])) }}
                      required
                    />
                    <SelectField
                      label="Section"
                      value={form.sectionId}
                      onChange={(v) => patch("sectionId", v)}
                      options={
                        !form.gradeId
                          ? { "": "Select a class first" }
                          : sectionRequired
                            ? {
                                "": "Select section",
                                ...Object.fromEntries(
                                  sectionsForSelectedGrade.map((s) => [s.id, sectionSelectLabel(s, grades)]),
                                ),
                              }
                            : { "": "No sections for this class" }
                      }
                      required={sectionRequired}
                      disabled={!form.gradeId || !sectionRequired}
                      description={
                        form.gradeId && !sectionRequired ? (
                          <span>
                            Add a section for this class in{" "}
                            <Link
                              href="/academic-management/classes"
                              className="text-primary underline-offset-4 hover:underline"
                            >
                              Classes and sections
                            </Link>{" "}
                            before enrolling a student.
                          </span>
                        ) : undefined
                      }
                    />
                    <TextField label="Roll number" value={form.rollNumber} onChange={(v) => patch("rollNumber", v)} required />
                  </div>
                </FieldSet>

                <FieldSet>
                  <FieldLegend variant="legend">Address</FieldLegend>
                  <div className="grid gap-4 md:grid-cols-2">
                    <TextField
                      label="Address line 1"
                      value={form.addressLine1}
                      onChange={(v) => patch("addressLine1", v)}
                      className="md:col-span-2"
                      required
                    />
                    <TextField
                      label="Address line 2"
                      value={form.addressLine2}
                      onChange={(v) => patch("addressLine2", v)}
                      className="md:col-span-2"
                    />
                    <TextField label="City" value={form.city} onChange={(v) => patch("city", v)} required />
                    <TextField label="State" value={form.state} onChange={(v) => patch("state", v)} required />
                    <TextField label="Postal code" value={form.postalCode} onChange={(v) => patch("postalCode", v)} required />
                    <TextField label="Country" value={form.country} onChange={(v) => patch("country", v)} required />
                  </div>
                </FieldSet>

                <Collapsible className="rounded-lg border border-border/60 bg-muted/30">
                  <CollapsibleTrigger className="flex w-full items-center justify-between px-4 py-3 text-left text-sm font-medium text-muted-foreground hover:text-foreground">
                    Caste and community (optional)
                    <IconChevronDown className="size-4" />
                  </CollapsibleTrigger>
                  <CollapsibleContent className="border-t px-4 py-4">
                    <div className="grid gap-4 md:grid-cols-2">
                      <TextField label="Category" value={form.casteCategory} onChange={(v) => patch("casteCategory", v)} />
                      <TextField
                        label="Subcategory"
                        value={form.casteSubcategory}
                        onChange={(v) => patch("casteSubcategory", v)}
                      />
                      <TextField label="Community" value={form.community} onChange={(v) => patch("community", v)} />
                    </div>
                    <p className="mt-2 text-xs text-muted-foreground">
                      Used for statutory reporting where required. Visible only to school administrators.
                    </p>
                  </CollapsibleContent>
                </Collapsible>

                <FieldSet>
                  <div className="flex items-center justify-between gap-2">
                    <FieldLegend variant="legend">Parents/guardians</FieldLegend>
                    <Button type="button" variant="outline" size="sm" onClick={addGuardian}>
                      <IconPlus data-icon="inline-start" />
                      Add parent/guardian
                    </Button>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    At least one parent or guardian is required. Mark one as primary.
                  </p>
                  <div className="flex flex-col gap-4">
                    {form.guardians.map((guardian, index) => (
                      <FormField key={index} className="rounded-lg border p-4">
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-sm font-medium">
                            Parent/guardian {index + 1}
                          </p>
                          {form.guardians.length > 1 ? (
                            <Button type="button" variant="ghost" size="sm" onClick={() => removeGuardian(index)}>
                              <IconTrash className="size-4" />
                              Remove
                            </Button>
                          ) : null}
                        </div>
                        <div className="grid gap-3 md:grid-cols-2">
                          <TextField
                            label="Full name"
                            value={guardian.fullName}
                            onChange={(v) => patchGuardian(index, { fullName: v })}
                            required
                          />
                          <SelectField
                            label="Relationship"
                            value={guardian.relationshipType}
                            onChange={(v) =>
                              patchGuardian(index, { relationshipType: v as GuardianInput["relationshipType"] })
                            }
                            options={{
                              father: "Father",
                              mother: "Mother",
                              guardian: "Legal guardian",
                              grandparent: "Grandparent",
                              other: "Other",
                            }}
                          />
                          <TextField
                            label="Phone"
                            value={guardian.phone}
                            onChange={(v) => patchGuardian(index, { phone: v })}
                            required
                          />
                          <TextField
                            label="Alternate phone"
                            value={guardian.phoneAlt}
                            onChange={(v) => patchGuardian(index, { phoneAlt: v })}
                          />
                          <TextField
                            label="Email"
                            type="email"
                            value={guardian.email}
                            onChange={(v) => patchGuardian(index, { email: v })}
                          />
                          <TextField
                            label="Occupation"
                            value={guardian.occupation}
                            onChange={(v) => patchGuardian(index, { occupation: v })}
                          />
                          <label className="flex items-center gap-2 text-sm md:col-span-2">
                            <input
                              type="checkbox"
                              checked={guardian.isPrimary}
                              onChange={(event) => {
                                const checked = event.target.checked
                                setForm((current) => ({
                                  ...current,
                                  guardians: current.guardians.map((row, i) => ({
                                    ...row,
                                    isPrimary: i === index ? checked : checked ? false : row.isPrimary,
                                  })),
                                }))
                              }}
                            />
                            Primary parent/guardian
                          </label>
                          <label className="flex items-center gap-2 text-sm md:col-span-2">
                            <input
                              type="checkbox"
                              checked={guardian.isEmergencyContact}
                              onChange={(event) =>
                                patchGuardian(index, { isEmergencyContact: event.target.checked })
                              }
                            />
                            Emergency contact
                          </label>
                        </div>
                      </FormField>
                    ))}
                  </div>
                </FieldSet>

                {isEdit ? (
                  <p className="text-sm text-muted-foreground">
                    Portal sign-in is managed on the student profile under the Portal account tab.
                  </p>
                ) : (
                  <FieldSet>
                    <FieldLegend variant="legend">Student portal account</FieldLegend>
                    <label className="flex items-center gap-2 text-sm">
                      <input
                        type="checkbox"
                        checked={form.enablePortalAccount}
                        onChange={(event) => patch("enablePortalAccount", event.target.checked)}
                      />
                      Create a portal login when this student is saved
                    </label>
                    {form.enablePortalAccount ? (
                      <div className="mt-2 space-y-1 rounded-md border bg-muted/40 px-3 py-2 text-sm">
                        <p>
                          Username:{" "}
                          <span className="font-medium text-foreground">{portalUsernameExample}</span>
                          <span className="text-muted-foreground"> (assigned when saved)</span>
                        </p>
                        <FieldDescription>
                          Initial password: student&apos;s date of birth as DDMMYYYY
                          {portalPasswordExample ? (
                            <>
                              {" "}
                              (e.g. <span className="font-medium text-foreground">{portalPasswordExample}</span>)
                            </>
                          ) : (
                            ". Enter date of birth above to preview the format"
                          )}
                          . The password is temporary and must be changed on first login. It is never shown again after
                          save.
                        </FieldDescription>
                      </div>
                    ) : null}
                  </FieldSet>
                )}

                <TextField
                  label="Internal notes"
                  value={form.internalNotes}
                  onChange={(v) => patch("internalNotes", v)}
                  className="w-full"
                />
              </div>
            )}
          </div>

          <SheetFooter className="flex-row justify-end gap-2 border-t px-6 py-4">
            <Button type="button" variant="outline" onClick={closeExplicit} disabled={submitting}>
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={loading || submitting || (Boolean(form.gradeId) && !sectionRequired)}
            >
              {submitting ? (isEdit ? "Saving…" : "Creating…") : isEdit ? "Save changes" : "Create student"}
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
  type = "text",
  required,
  className,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  type?: string
  required?: boolean
  className?: string
}) {
  const id = label.replace(/\s+/g, "-").toLowerCase()
  return (
    <FormField className={className}>
      <Label htmlFor={id}>
        {label}
        {required ? <RequiredMark /> : null}
      </Label>
      <Input id={id} type={type} value={value} onChange={(event) => onChange(event.target.value)} required={required} />
    </FormField>
  )
}

function SelectField({
  label,
  value,
  onChange,
  options,
  required,
  disabled,
  description,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  options: Record<string, string>
  required?: boolean
  disabled?: boolean
  description?: React.ReactNode
}) {
  const id = label.replace(/\s+/g, "-").toLowerCase()
  return (
    <FormField>
      <Label htmlFor={id}>
        {label}
        {required ? <RequiredMark /> : null}
      </Label>
      <select
        id={id}
        className="border-input bg-background h-9 w-full rounded-md border px-3 text-sm disabled:opacity-60"
        value={value}
        required={required}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value)}
      >
        {Object.entries(options).map(([key, text]) => (
          <option key={key || "empty"} value={key}>
            {text}
          </option>
        ))}
      </select>
      {description ? <FieldDescription>{description}</FieldDescription> : null}
    </FormField>
  )
}

function FormField({ className, children }: { className?: string; children?: React.ReactNode }) {
  return <div className={cn("flex flex-col gap-2", className)}>{children}</div>
}

function RequiredMark() {
  return (
    <span className="text-destructive ml-0.5" aria-hidden>
      *
    </span>
  )
}