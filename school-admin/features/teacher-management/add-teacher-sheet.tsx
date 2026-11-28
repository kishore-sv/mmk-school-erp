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
import { academicYearSelectRecord } from "@/lib/academic-year-select-label"
import { api } from "@/lib/api"
import { notifyApiFailure, notifyError, notifySuccess } from "@/lib/notify"
import { IconPlus, IconTrash } from "@tabler/icons-react"

import type { AcademicYear, Grade, Section } from "../student-management/student-types"
import { sectionSelectLabel } from "../student-management/student-types"
import type {
  ClassTeacherAssignment,
  ClassTeacherAssignmentInput,
  Department,
  SectionAssignmentInput,
  SubjectAssignmentInput,
  SectionAssignment,
  SubjectAssignment,
  TeacherDetail,
  TeacherDraftPayload,
  TeacherListItem,
} from "./teacher-types"
import { employmentStatusLabels, employmentTypeLabels } from "./teacher-types"

type DraftRecord = {
  id: string
  payload: TeacherDraftPayload
  updatedAt: string
  expiresAt: string
}

type SubjectOption = { id: string; name: string; code: string }

type TeacherForm = {
  employeeId: string
  firstName: string
  middleName: string
  lastName: string
  dateOfBirth: string
  gender: string
  bloodGroup: string
  personalEmail: string
  personalPhone: string
  personalPhoneAlt: string
  departmentId: string
  designation: string
  employmentType: string
  employmentStatus: string
  joiningDate: string
  reportingManagerId: string
  workEmail: string
  workPhone: string
  qualification: string
  specialization: string
  yearsExperience: string
  addressLine1: string
  addressLine2: string
  city: string
  state: string
  postalCode: string
  country: string
  emergencyContactName: string
  emergencyContactRelationship: string
  emergencyContactPhone: string
  internalNotes: string
  subjectAssignments: SubjectAssignmentInput[]
  sectionAssignments: SectionAssignmentInput[]
  classTeacherAssignments: ClassTeacherAssignmentInput[]
  enablePortalAccount: boolean
  photoUploadId: string | null
  photoPreviewUrl: string | null
}

const emptyAssignment = (): SubjectAssignmentInput => ({
  academicYearId: "",
  subjectId: "",
  gradeId: "",
  sectionId: "",
  isPrimary: false,
})

const emptySectionAssignment = (): SectionAssignmentInput => ({
  academicYearId: "",
  gradeId: "",
  sectionId: "",
})

const emptyClassTeacherAssignment = (): ClassTeacherAssignmentInput => ({
  academicYearId: "",
  gradeId: "",
  sectionId: "",
})

const emptyForm = (country = "India"): TeacherForm => ({
  employeeId: "",
  firstName: "",
  middleName: "",
  lastName: "",
  dateOfBirth: "",
  gender: "",
  bloodGroup: "",
  personalEmail: "",
  personalPhone: "",
  personalPhoneAlt: "",
  departmentId: "",
  designation: "",
  employmentType: "full_time",
  employmentStatus: "active",
  joiningDate: new Date().toISOString().slice(0, 10),
  reportingManagerId: "",
  workEmail: "",
  workPhone: "",
  qualification: "",
  specialization: "",
  yearsExperience: "",
  addressLine1: "",
  addressLine2: "",
  city: "",
  state: "",
  postalCode: "",
  country,
  emergencyContactName: "",
  emergencyContactRelationship: "",
  emergencyContactPhone: "",
  internalNotes: "",
  subjectAssignments: [],
  sectionAssignments: [],
  classTeacherAssignments: [],
  enablePortalAccount: true,
  photoUploadId: null,
  photoPreviewUrl: null,
})

function formFromDraft(payload: TeacherDraftPayload, defaults: TeacherForm): TeacherForm {
  const subjectAssignments = Array.isArray(payload.subjectAssignments)
    ? (payload.subjectAssignments as SubjectAssignmentInput[])
    : defaults.subjectAssignments
  const sectionAssignments = Array.isArray(payload.sectionAssignments)
    ? (payload.sectionAssignments as SectionAssignmentInput[])
    : defaults.sectionAssignments
  const classTeacherAssignments = Array.isArray(payload.classTeacherAssignments)
    ? (payload.classTeacherAssignments as ClassTeacherAssignmentInput[])
    : defaults.classTeacherAssignments
  return {
    ...defaults,
    employeeId: (payload.employeeId as string) ?? defaults.employeeId,
    firstName: (payload.firstName as string) ?? defaults.firstName,
    middleName: (payload.middleName as string) ?? defaults.middleName,
    lastName: (payload.lastName as string) ?? defaults.lastName,
    dateOfBirth: (payload.dateOfBirth as string) ?? defaults.dateOfBirth,
    gender: (payload.gender as string) ?? defaults.gender,
    bloodGroup: (payload.bloodGroup as string) ?? defaults.bloodGroup,
    personalEmail: (payload.personalEmail as string) ?? defaults.personalEmail,
    personalPhone: (payload.personalPhone as string) ?? defaults.personalPhone,
    personalPhoneAlt: (payload.personalPhoneAlt as string) ?? defaults.personalPhoneAlt,
    departmentId: (payload.departmentId as string) ?? defaults.departmentId,
    designation: (payload.designation as string) ?? defaults.designation,
    employmentType: (payload.employmentType as string) ?? defaults.employmentType,
    employmentStatus: (payload.employmentStatus as string) ?? defaults.employmentStatus,
    joiningDate: (payload.joiningDate as string) ?? defaults.joiningDate,
    reportingManagerId: (payload.reportingManagerId as string) ?? defaults.reportingManagerId,
    workEmail: (payload.workEmail as string) ?? defaults.workEmail,
    workPhone: (payload.workPhone as string) ?? defaults.workPhone,
    qualification: (payload.qualification as string) ?? defaults.qualification,
    specialization: (payload.specialization as string) ?? defaults.specialization,
    yearsExperience:
      payload.yearsExperience != null ? String(payload.yearsExperience) : defaults.yearsExperience,
    addressLine1: (payload.addressLine1 as string) ?? defaults.addressLine1,
    addressLine2: (payload.addressLine2 as string) ?? defaults.addressLine2,
    city: (payload.city as string) ?? defaults.city,
    state: (payload.state as string) ?? defaults.state,
    postalCode: (payload.postalCode as string) ?? defaults.postalCode,
    country: (payload.country as string) ?? defaults.country,
    emergencyContactName: (payload.emergencyContactName as string) ?? defaults.emergencyContactName,
    emergencyContactRelationship:
      (payload.emergencyContactRelationship as string) ?? defaults.emergencyContactRelationship,
    emergencyContactPhone: (payload.emergencyContactPhone as string) ?? defaults.emergencyContactPhone,
    internalNotes: (payload.internalNotes as string) ?? defaults.internalNotes,
    subjectAssignments,
    sectionAssignments,
    classTeacherAssignments,
    enablePortalAccount: (payload.enablePortalAccount as boolean) ?? defaults.enablePortalAccount,
    photoUploadId: (payload.photoUploadId as string) ?? defaults.photoUploadId,
    photoPreviewUrl: defaults.photoPreviewUrl,
  }
}

function formToDraftPayload(form: TeacherForm): TeacherDraftPayload {
  const { photoPreviewUrl: _preview, yearsExperience, ...rest } = form
  return {
    ...rest,
    departmentId: rest.departmentId || null,
    reportingManagerId: rest.reportingManagerId || null,
    gender: rest.gender || undefined,
    employmentType: rest.employmentType || undefined,
    employmentStatus: rest.employmentStatus || undefined,
    yearsExperience: yearsExperience.trim() ? Number.parseInt(yearsExperience, 10) : undefined,
    photoUploadId: rest.photoUploadId ?? undefined,
    subjectAssignments: form.subjectAssignments.filter((a) => a.academicYearId && a.subjectId),
    sectionAssignments: form.sectionAssignments.filter((a) => a.academicYearId && a.gradeId && a.sectionId),
    classTeacherAssignments: form.classTeacherAssignments.filter(
      (a) => a.academicYearId && a.gradeId && a.sectionId,
    ),
  }
}

function formToCreateBody(form: TeacherForm, draftId: string | null) {
  const years = form.yearsExperience.trim()
  return {
    employeeId: form.employeeId.trim() || undefined,
    firstName: form.firstName.trim(),
    middleName: form.middleName.trim() || undefined,
    lastName: form.lastName.trim(),
    dateOfBirth: form.dateOfBirth || undefined,
    gender: form.gender || undefined,
    bloodGroup: form.bloodGroup.trim() || undefined,
    photoUploadId: form.photoUploadId ?? undefined,
    personalEmail: form.personalEmail.trim() || undefined,
    personalPhone: form.personalPhone.trim() || undefined,
    personalPhoneAlt: form.personalPhoneAlt.trim() || undefined,
    departmentId: form.departmentId || null,
    designation: form.designation.trim(),
    employmentType: form.employmentType || undefined,
    employmentStatus: form.employmentStatus || undefined,
    joiningDate: form.joiningDate,
    reportingManagerId: form.reportingManagerId || null,
    workEmail: form.workEmail.trim(),
    workPhone: form.workPhone.trim() || undefined,
    qualification: form.qualification.trim() || undefined,
    specialization: form.specialization.trim() || undefined,
    yearsExperience: years ? Number.parseInt(years, 10) : undefined,
    addressLine1: form.addressLine1.trim(),
    addressLine2: form.addressLine2.trim() || undefined,
    city: form.city.trim(),
    state: form.state.trim(),
    postalCode: form.postalCode.trim(),
    country: form.country.trim(),
    emergencyContactName: form.emergencyContactName.trim() || undefined,
    emergencyContactRelationship: form.emergencyContactRelationship.trim() || undefined,
    emergencyContactPhone: form.emergencyContactPhone.trim() || undefined,
    internalNotes: form.internalNotes.trim() || undefined,
    subjectAssignments: form.subjectAssignments
      .filter((a) => a.academicYearId && a.subjectId)
      .map((a) => ({
        academicYearId: a.academicYearId,
        subjectId: a.subjectId,
        gradeId: a.gradeId || undefined,
        sectionId: a.sectionId || undefined,
        isPrimary: a.isPrimary,
      })),
    sectionAssignments: form.sectionAssignments.filter((a) => a.academicYearId && a.gradeId && a.sectionId),
    classTeacherAssignments: form.classTeacherAssignments.filter(
      (a) => a.academicYearId && a.gradeId && a.sectionId,
    ),
    enablePortalAccount: form.enablePortalAccount,
    draftId: draftId ?? undefined,
    clientSubmitKey: crypto.randomUUID(),
  }
}

function formToUpdateBody(form: TeacherForm) {
  const body = formToCreateBody(form, null)
  const { draftId: _d, clientSubmitKey: _k, ...rest } = body as typeof body & {
    draftId?: string
    clientSubmitKey?: string
  }
  return rest
}

function formFromTeacher(
  teacher: TeacherDetail,
  subjectAssignments: SubjectAssignment[],
  sectionAssignments: SectionAssignment[],
  classTeacherAssignments: ClassTeacherAssignment[],
  defaults: TeacherForm,
): TeacherForm {
  return {
    ...defaults,
    employeeId: teacher.employeeId,
    firstName: teacher.firstName,
    middleName: teacher.middleName ?? "",
    lastName: teacher.lastName,
    dateOfBirth: teacher.dateOfBirth ?? "",
    gender: teacher.gender ?? "",
    bloodGroup: teacher.bloodGroup ?? "",
    personalEmail: teacher.personalEmail ?? "",
    personalPhone: teacher.personalPhone ?? "",
    personalPhoneAlt: teacher.personalPhoneAlt ?? "",
    departmentId: teacher.departmentId ?? "",
    designation: teacher.designation,
    employmentType: teacher.employmentType,
    employmentStatus: teacher.employmentStatus,
    joiningDate: teacher.joiningDate,
    reportingManagerId: teacher.reportingManagerId ?? "",
    workEmail: teacher.workEmail,
    workPhone: teacher.workPhone ?? "",
    qualification: teacher.qualification ?? "",
    specialization: teacher.specialization ?? "",
    yearsExperience: teacher.yearsExperience != null ? String(teacher.yearsExperience) : "",
    addressLine1: teacher.address.line1,
    addressLine2: teacher.address.line2 ?? "",
    city: teacher.address.city,
    state: teacher.address.state,
    postalCode: teacher.address.postalCode,
    country: teacher.address.country,
    emergencyContactName: teacher.emergencyContact.name ?? "",
    emergencyContactRelationship: teacher.emergencyContact.relationship ?? "",
    emergencyContactPhone: teacher.emergencyContact.phone ?? "",
    internalNotes: teacher.internalNotes ?? "",
    subjectAssignments: subjectAssignments
      .filter((a) => a.status === "active")
      .map((a) => ({
        academicYearId: a.academicYearId,
        subjectId: a.subjectId,
        gradeId: a.gradeId ?? "",
        sectionId: a.sectionId ?? "",
        isPrimary: a.isPrimary,
      })),
    sectionAssignments: sectionAssignments
      .filter((a) => a.status === "active")
      .map((a) => ({
        academicYearId: a.academicYearId,
        gradeId: a.gradeId,
        sectionId: a.sectionId,
      })),
    classTeacherAssignments:
      classTeacherAssignments.length > 0
        ? classTeacherAssignments
            .filter((a) => a.status === "active")
            .map((a) => ({
              academicYearId: a.academicYearId,
              gradeId: a.gradeId,
              sectionId: a.sectionId,
            }))
        : sectionAssignments
            .filter((a) => a.status === "active")
            .map((a) => ({
              academicYearId: a.academicYearId,
              gradeId: a.gradeId,
              sectionId: a.sectionId,
            })),
    enablePortalAccount: false,
    photoUploadId: null,
    photoPreviewUrl: teacher.photoUrl,
  }
}

export function AddTeacherSheet({
  open,
  onOpenChange,
  onCreated,
  mode = "create",
  teacherId,
  onUpdated,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  onCreated?: () => void
  mode?: "create" | "edit"
  teacherId?: string
  onUpdated?: () => void
}) {
  const router = useRouter()
  const [years, setYears] = useState<AcademicYear[]>([])
  const [grades, setGrades] = useState<Grade[]>([])
  const [sections, setSections] = useState<Section[]>([])
  const [subjects, setSubjects] = useState<SubjectOption[]>([])
  const [departments, setDepartments] = useState<Department[]>([])
  const [managers, setManagers] = useState<Array<{ id: string; displayName: string }>>([])
  const [form, setForm] = useState<TeacherForm>(emptyForm())
  const [draftId, setDraftId] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const skipAutosave = useRef(true)
  const uploadPending = useRef(false)

  const isEdit = mode === "edit" && Boolean(teacherId)

  const activeYear = years.find((y) => y.status === "active")

  const loadLookups = useCallback(async () => {
    const [yearsResult, gradesResult, subjectsResult, departmentsResult, teachersResult] = await Promise.all([
      api<{ academicYears: AcademicYear[] }>("/academic-years"),
      api<{ grades: Grade[] }>("/grades"),
      api<{ subjects: SubjectOption[] }>("/subjects"),
      api<{ departments: Department[] }>("/departments"),
      api<{ teachers: TeacherListItem[] }>("/teachers?pageSize=100&status=active").catch(() => ({ teachers: [] })),
    ])
    setYears(yearsResult.academicYears)
    setGrades(gradesResult.grades)
    setSubjects(subjectsResult.subjects)
    setDepartments(departmentsResult.departments.filter((d) => d.status === "active"))
    setManagers(teachersResult.teachers.map((t) => ({ id: t.id, displayName: t.displayName })))
    const year = yearsResult.academicYears.find((y) => y.status === "active")
    if (year) {
      const sectionResult = await api<{ sections: Section[] }>(
        `/sections?academicYearId=${encodeURIComponent(year.id)}`,
      )
      setSections(sectionResult.sections)
    }
  }, [])

  const loadDraft = useCallback(async () => {
    const result = await api<{ draft: DraftRecord }>("/teachers/drafts/current")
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
        await loadLookups()
        if (cancelled) return
        if (isEdit && teacherId) {
          const detail = await api<{
            teacher: TeacherDetail
            subjectAssignments: SubjectAssignment[]
            sectionAssignments: SectionAssignment[]
            classTeacherAssignments: ClassTeacherAssignment[]
          }>(`/teachers/${teacherId}`)
          if (cancelled) return
          skipAutosave.current = true
          setDraftId(null)
          setForm(
            formFromTeacher(
              detail.teacher,
              detail.subjectAssignments,
              detail.sectionAssignments,
              detail.classTeacherAssignments ?? [],
              emptyForm(),
            ),
          )
        } else {
          await loadDraft()
        }
      } catch (caught) {
        notifyApiFailure(
          caught,
          isEdit ? "Teacher details could not be loaded" : "Teacher draft could not be loaded",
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
  }, [open, isEdit, loadDraft, loadLookups, teacherId])

  useEffect(() => {
    const yearId =
      form.subjectAssignments[0]?.academicYearId ||
      form.classTeacherAssignments[0]?.academicYearId ||
      form.sectionAssignments[0]?.academicYearId ||
      activeYear?.id
    if (!open || !yearId) {
      return
    }
    void api<{ sections: Section[] }>(`/sections?academicYearId=${encodeURIComponent(yearId)}`)
      .then((result) => setSections(result.sections))
      .catch(() => undefined)
  }, [open, activeYear?.id, form.subjectAssignments, form.sectionAssignments, form.classTeacherAssignments])

  useEffect(() => {
    if (!open || isEdit || !draftId || skipAutosave.current) {
      return
    }
    const handle = window.setTimeout(() => {
      void api<{ draft: DraftRecord }>(`/teachers/drafts/${draftId}`, {
        method: "PATCH",
        body: JSON.stringify({ payload: formToDraftPayload(form) }),
      }).catch(() => undefined)
    }, 600)
    return () => window.clearTimeout(handle)
  }, [form, draftId, open])

  function patch<K extends keyof TeacherForm>(key: K, value: TeacherForm[K]) {
    setForm((current) => ({ ...current, [key]: value }))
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
      }>("/teachers/photo-uploads", {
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
      await api(`/teachers/photo-uploads/${started.uploadId}/complete`, { method: "POST", body: "{}" })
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
      if (isEdit && teacherId) {
        await api(`/teachers/${teacherId}`, {
          method: "PATCH",
          body: JSON.stringify(formToUpdateBody(form)),
        })
        notifySuccess("Teacher updated")
        onOpenChange(false)
        onUpdated?.()
      } else {
        const result = await api<{ teacher: { id: string } }>("/teachers", {
          method: "POST",
          body: JSON.stringify(formToCreateBody(form, draftId)),
        })
        notifySuccess("Teacher created")
        onOpenChange(false)
        onCreated?.()
        router.push(`/teacher-management/directory/${result.teacher.id}`)
      }
    } catch (caught) {
      notifyApiFailure(caught, isEdit ? "Teacher was not updated" : "Teacher was not created")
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
          <SheetTitle>{isEdit ? "Edit teacher" : "Add teacher"}</SheetTitle>
          <SheetDescription>
            {isEdit
              ? "Update employment details and academic assignments."
              : "Create a teacher profile with employment and optional academic assignments. Changes are saved as a draft while you work."}
          </SheetDescription>
        </SheetHeader>

        <form className="flex min-h-0 flex-1 flex-col" onSubmit={(event) => void submit(event)}>
          <div className="flex-1 overflow-y-auto px-6 py-6">
            {loading ? (
              <p className="text-sm text-muted-foreground">Loading form…</p>
            ) : (
              <div className="flex flex-col gap-8">
                <FieldSet>
                  <FieldLegend variant="legend">Personal information</FieldLegend>
                  <div className="grid gap-4 md:grid-cols-2">
                    <TextField label="First name" value={form.firstName} onChange={(v) => patch("firstName", v)} required />
                    <TextField label="Middle name" value={form.middleName} onChange={(v) => patch("middleName", v)} />
                    <TextField label="Last name" value={form.lastName} onChange={(v) => patch("lastName", v)} required />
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
                    <TextField label="Blood group" value={form.bloodGroup} onChange={(v) => patch("bloodGroup", v)} />
                    <TextField label="Personal email" value={form.personalEmail} onChange={(v) => patch("personalEmail", v)} />
                    <TextField label="Personal phone" value={form.personalPhone} onChange={(v) => patch("personalPhone", v)} />
                    <TextField
                      label="Alternate personal phone"
                      value={form.personalPhoneAlt}
                      onChange={(v) => patch("personalPhoneAlt", v)}
                    />
                  </div>
                  <PhotoField previewUrl={form.photoPreviewUrl} onFile={(file) => void uploadPhoto(file)} />
                </FieldSet>

                <FieldSet>
                  <FieldLegend variant="legend">Employment</FieldLegend>
                  <div className="grid gap-4 md:grid-cols-2">
                    <TextField
                      label="Employee ID"
                      value={form.employeeId}
                      onChange={(v) => patch("employeeId", v)}
                      description="Leave blank to use the system staff number."
                    />
                    <TextField label="Designation" value={form.designation} onChange={(v) => patch("designation", v)} required />
                    <SelectField
                      label="Department"
                      value={form.departmentId}
                      onChange={(v) => patch("departmentId", v)}
                      options={{ "": "None", ...Object.fromEntries(departments.map((d) => [d.id, d.name])) }}
                    />
                    <SelectField
                      label="Employment type"
                      value={form.employmentType}
                      onChange={(v) => patch("employmentType", v)}
                      options={employmentTypeLabels}
                    />
                    <SelectField
                      label="Employment status"
                      value={form.employmentStatus}
                      onChange={(v) => patch("employmentStatus", v)}
                      options={employmentStatusLabels}
                    />
                    <TextField
                      label="Joining date"
                      type="date"
                      value={form.joiningDate}
                      onChange={(v) => patch("joiningDate", v)}
                      required
                    />
                    <SelectField
                      label="Reporting manager"
                      value={form.reportingManagerId}
                      onChange={(v) => patch("reportingManagerId", v)}
                      options={{ "": "None", ...Object.fromEntries(managers.map((m) => [m.id, m.displayName])) }}
                    />
                    <TextField label="Work email" value={form.workEmail} onChange={(v) => patch("workEmail", v)} required />
                    <TextField label="Work phone" value={form.workPhone} onChange={(v) => patch("workPhone", v)} />
                  </div>
                  <FieldDescription>
                    Portal login uses the work email as username when provisioning is enabled below.
                  </FieldDescription>
                </FieldSet>

                <FieldSet>
                  <FieldLegend variant="legend">Qualifications</FieldLegend>
                  <div className="grid gap-4 md:grid-cols-2">
                    <TextField label="Qualification" value={form.qualification} onChange={(v) => patch("qualification", v)} />
                    <TextField label="Specialization" value={form.specialization} onChange={(v) => patch("specialization", v)} />
                    <TextField
                      label="Years of experience"
                      type="number"
                      value={form.yearsExperience}
                      onChange={(v) => patch("yearsExperience", v)}
                    />
                  </div>
                  <TextAreaField label="Internal notes" value={form.internalNotes} onChange={(v) => patch("internalNotes", v)} />
                </FieldSet>

                <FieldSet>
                  <FieldLegend variant="legend">Address</FieldLegend>
                  <div className="grid gap-4 md:grid-cols-2">
                    <TextField label="Address line 1" value={form.addressLine1} onChange={(v) => patch("addressLine1", v)} required className="md:col-span-2" />
                    <TextField label="Address line 2" value={form.addressLine2} onChange={(v) => patch("addressLine2", v)} className="md:col-span-2" />
                    <TextField label="City" value={form.city} onChange={(v) => patch("city", v)} required />
                    <TextField label="State" value={form.state} onChange={(v) => patch("state", v)} required />
                    <TextField label="Postal code" value={form.postalCode} onChange={(v) => patch("postalCode", v)} required />
                    <TextField label="Country" value={form.country} onChange={(v) => patch("country", v)} required />
                  </div>
                </FieldSet>

                <FieldSet>
                  <FieldLegend variant="legend">Emergency contact</FieldLegend>
                  <div className="grid gap-4 md:grid-cols-2">
                    <TextField label="Name" value={form.emergencyContactName} onChange={(v) => patch("emergencyContactName", v)} />
                    <TextField
                      label="Relationship"
                      value={form.emergencyContactRelationship}
                      onChange={(v) => patch("emergencyContactRelationship", v)}
                    />
                    <TextField label="Phone" value={form.emergencyContactPhone} onChange={(v) => patch("emergencyContactPhone", v)} />
                  </div>
                </FieldSet>

                <FieldSet>
                  <FieldLegend variant="legend">Academic assignments (optional)</FieldLegend>
                  <p className="text-sm text-muted-foreground">
                    Assign subjects this teacher teaches, sections they are linked to, and class-teacher roles for parent
                    portal contact. You can add more than one class teacher to the same section.
                  </p>
                  <FieldLegend variant="label" className="mt-2">
                    Subject teaching
                  </FieldLegend>
                  {form.subjectAssignments.map((row, index) => (
                    <AssignmentRow key={`subject-${index}`} title={`Subject assignment ${index + 1}`}>
                      <SelectField
                        label="Academic year"
                        value={row.academicYearId}
                        onChange={(v) => {
                          const next = [...form.subjectAssignments]
                          next[index] = { ...row, academicYearId: v }
                          patch("subjectAssignments", next)
                        }}
                        options={{ "": "Select year", ...academicYearSelectRecord(years) }}
                      />
                      <SelectField
                        label="Subject"
                        value={row.subjectId}
                        onChange={(v) => {
                          const next = [...form.subjectAssignments]
                          next[index] = { ...row, subjectId: v }
                          patch("subjectAssignments", next)
                        }}
                        options={{ "": "Select subject", ...Object.fromEntries(subjects.map((s) => [s.id, s.name])) }}
                      />
                      <SelectField
                        label="Grade (optional)"
                        value={row.gradeId ?? ""}
                        onChange={(v) => {
                          const next = [...form.subjectAssignments]
                          next[index] = { ...row, gradeId: v, sectionId: "" }
                          patch("subjectAssignments", next)
                        }}
                        options={{ "": "Any", ...Object.fromEntries(grades.map((g) => [g.id, g.name])) }}
                      />
                      <SelectField
                        label="Section (optional)"
                        value={row.sectionId ?? ""}
                        onChange={(v) => {
                          const next = [...form.subjectAssignments]
                          next[index] = { ...row, sectionId: v }
                          patch("subjectAssignments", next)
                        }}
                        options={{
                          "": "Any",
                          ...Object.fromEntries(
                            sections
                              .filter((s) => !row.gradeId || s.gradeId === row.gradeId)
                              .map((s) => [s.id, sectionSelectLabel(s, grades)]),
                          ),
                        }}
                      />
                      <label className="flex items-center gap-2 text-sm">
                        <input
                          type="checkbox"
                          checked={Boolean(row.isPrimary)}
                          onChange={(event) => {
                            const next = [...form.subjectAssignments]
                            next[index] = { ...row, isPrimary: event.target.checked }
                            patch("subjectAssignments", next)
                          }}
                        />
                        Primary teacher for this subject
                      </label>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => patch("subjectAssignments", form.subjectAssignments.filter((_, i) => i !== index))}
                      >
                        <IconTrash className="size-4" />
                        Remove
                      </Button>
                    </AssignmentRow>
                  ))}
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      patch("subjectAssignments", [
                        ...form.subjectAssignments,
                        { ...emptyAssignment(), academicYearId: activeYear?.id ?? "" },
                      ])
                    }
                  >
                    <IconPlus data-icon="inline-start" />
                    Add subject assignment
                  </Button>

                  <FieldLegend variant="label" className="mt-6">
                    Section link
                  </FieldLegend>
                  <FieldDescription>
                    Associate this teacher with a grade and section (for example timetable or attendance context).
                  </FieldDescription>
                  {form.sectionAssignments.map((row, index) => (
                    <AssignmentRow key={`section-${index}`} title={`Section link ${index + 1}`}>
                      <SelectField
                        label="Academic year"
                        value={row.academicYearId}
                        onChange={(v) => {
                          const next = [...form.sectionAssignments]
                          next[index] = { ...row, academicYearId: v }
                          patch("sectionAssignments", next)
                        }}
                        options={{ "": "Select year", ...academicYearSelectRecord(years) }}
                      />
                      <SelectField
                        label="Grade"
                        value={row.gradeId}
                        onChange={(v) => {
                          const next = [...form.sectionAssignments]
                          next[index] = { ...row, gradeId: v, sectionId: "" }
                          patch("sectionAssignments", next)
                        }}
                        options={{ "": "Select grade", ...Object.fromEntries(grades.map((g) => [g.id, g.name])) }}
                      />
                      <SelectField
                        label="Section"
                        value={row.sectionId}
                        onChange={(v) => {
                          const next = [...form.sectionAssignments]
                          next[index] = { ...row, sectionId: v }
                          patch("sectionAssignments", next)
                        }}
                        options={{
                          "": "Select section",
                          ...Object.fromEntries(
                            sections.filter((s) => s.gradeId === row.gradeId).map((s) => [s.id, sectionSelectLabel(s, grades)]),
                          ),
                        }}
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => patch("sectionAssignments", form.sectionAssignments.filter((_, i) => i !== index))}
                      >
                        <IconTrash className="size-4" />
                        Remove
                      </Button>
                    </AssignmentRow>
                  ))}
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      patch("sectionAssignments", [
                        ...form.sectionAssignments,
                        { ...emptySectionAssignment(), academicYearId: activeYear?.id ?? "" },
                      ])
                    }
                  >
                    <IconPlus data-icon="inline-start" />
                    Add section link
                  </Button>

                  <FieldLegend variant="label" className="mt-6">
                    Class teacher
                  </FieldLegend>
                  <FieldDescription>
                    Mark sections where this teacher is a class teacher. Parents will be able to reach class teachers
                    from the parent portal (coming later). Multiple teachers can be class teachers for one section.
                  </FieldDescription>
                  {form.classTeacherAssignments.map((row, index) => (
                    <AssignmentRow key={`class-teacher-${index}`} title={`Class teacher ${index + 1}`}>
                      <SelectField
                        label="Academic year"
                        value={row.academicYearId}
                        onChange={(v) => {
                          const next = [...form.classTeacherAssignments]
                          next[index] = { ...row, academicYearId: v }
                          patch("classTeacherAssignments", next)
                        }}
                        options={{ "": "Select year", ...academicYearSelectRecord(years) }}
                      />
                      <SelectField
                        label="Grade"
                        value={row.gradeId}
                        onChange={(v) => {
                          const next = [...form.classTeacherAssignments]
                          next[index] = { ...row, gradeId: v, sectionId: "" }
                          patch("classTeacherAssignments", next)
                        }}
                        options={{ "": "Select grade", ...Object.fromEntries(grades.map((g) => [g.id, g.name])) }}
                      />
                      <SelectField
                        label="Section"
                        value={row.sectionId}
                        onChange={(v) => {
                          const next = [...form.classTeacherAssignments]
                          next[index] = { ...row, sectionId: v }
                          patch("classTeacherAssignments", next)
                        }}
                        options={{
                          "": "Select section",
                          ...Object.fromEntries(
                            sections
                              .filter((s) => s.gradeId === row.gradeId)
                              .map((s) => [s.id, sectionSelectLabel(s, grades)]),
                          ),
                        }}
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() =>
                          patch(
                            "classTeacherAssignments",
                            form.classTeacherAssignments.filter((_, i) => i !== index),
                          )
                        }
                      >
                        <IconTrash className="size-4" />
                        Remove
                      </Button>
                    </AssignmentRow>
                  ))}
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      patch("classTeacherAssignments", [
                        ...form.classTeacherAssignments,
                        { ...emptyClassTeacherAssignment(), academicYearId: activeYear?.id ?? "" },
                      ])
                    }
                  >
                    <IconPlus data-icon="inline-start" />
                    Add class teacher role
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
                    Create a teacher portal account after save
                  </label>
                  <FieldDescription>Username will be the work email address.</FieldDescription>
                </FieldSet>
              </div>
            )}
          </div>

          <SheetFooter className="flex-row justify-end gap-2 border-t px-6 py-4">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={submitting}>
              Cancel
            </Button>
            <Button type="submit" disabled={loading || submitting}>
              {submitting
                ? isEdit
                  ? "Saving…"
                  : "Creating…"
                : isEdit
                  ? "Save changes"
                  : "Create teacher"}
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
  description,
  className,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  required?: boolean
  type?: string
  description?: string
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
      {description ? <p className="mt-1 text-xs text-muted-foreground">{description}</p> : null}
    </div>
  )
}

function TextAreaField({
  label,
  value,
  onChange,
}: {
  label: string
  value: string
  onChange: (value: string) => void
}) {
  const id = label.replace(/\s+/g, "-").toLowerCase()
  return (
    <div>
      <Label htmlFor={id}>{label}</Label>
      <textarea
        id={id}
        className="border-input bg-background min-h-24 w-full rounded-md border px-3 py-2 text-sm"
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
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

function PhotoField({ previewUrl, onFile }: { previewUrl: string | null; onFile: (file: File | undefined) => void }) {
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor="teacher-photo">Photo</Label>
      {previewUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={previewUrl} alt="" className="size-24 rounded-md object-cover" />
      ) : null}
      <Input
        id="teacher-photo"
        type="file"
        accept="image/png,image/jpeg,image/webp"
        onChange={(event) => onFile(event.target.files?.[0])}
      />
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

function AssignmentRow({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-lg border p-4">
      <p className="mb-3 text-sm font-medium">{title}</p>
      <div className="grid gap-4 md:grid-cols-2">{children}</div>
    </div>
  )
}