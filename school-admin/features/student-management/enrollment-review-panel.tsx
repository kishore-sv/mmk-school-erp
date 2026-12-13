"use client"

import Link from "next/link"
import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { IconDownload, IconExternalLink } from "@tabler/icons-react"

import { ConfirmDialog } from "@/components/confirm-dialog"
import { ApplicationStatusBadge } from "@/features/admission-management/application-status-badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { academicYearSelectLabel } from "@/lib/academic-year-select-label"
import {
  enrollFromApplication,
  getAdmissionApplication,
  getApplicationDocumentDownload,
  getEnrollmentSectionPlacement,
} from "@/lib/admissions/api"
import type { AdmissionApplicationDetail, EnrollmentSectionPlacement } from "@/lib/admissions/types"
import { api } from "@/lib/api"
import { formatDisplayDate, formatDisplayDateTime } from "@/lib/format-display-date"
import { notifyApiFailure, notifySuccess } from "@/lib/notify"
import { sectionSelectLabel } from "@/features/student-management/student-types"

type AcademicYear = { id: string; name: string; code: string; status: string }
type Grade = { id: string; name: string; code: string }
type Section = { id: string; name: string; code: string; gradeId: string; academicYearId: string }

type ParentListItem = {
  id: string
  fullName: string
  parentNumber: string
  phone: string
  email: string | null
}

type PortalAccessMode = "student" | "parent" | "both" | "none"

type StudentDraft = {
  firstName: string
  middleName: string
  lastName: string
  dateOfBirth: string
  gender: string
  previousSchool: string
  addressLine1: string
  addressLine2: string
  city: string
  state: string
  postalCode: string
  country: string
}

function studentDraftFromDetail(detail: AdmissionApplicationDetail): StudentDraft {
  return {
    firstName: detail.applicantFirstName,
    middleName: "",
    lastName: detail.applicantLastName,
    dateOfBirth: detail.dateOfBirth,
    gender: detail.gender ?? "",
    previousSchool: detail.previousSchool ?? "",
    addressLine1: detail.addressLine1 ?? "",
    addressLine2: detail.addressLine2 ?? "",
    city: detail.city ?? "",
    state: detail.state ?? "",
    postalCode: detail.postalCode ?? "",
    country: "India",
  }
}

export function EnrollmentReviewPanel({
  applicationId,
  onEnrolled,
}: {
  applicationId: string
  onEnrolled: () => void
}) {
  const [detail, setDetail] = useState<AdmissionApplicationDetail | null>(null)
  const [loading, setLoading] = useState(true)
  const [years, setYears] = useState<AcademicYear[]>([])
  const [grades, setGrades] = useState<Grade[]>([])
  const [sections, setSections] = useState<Section[]>([])
  const [studentDraft, setStudentDraft] = useState<StudentDraft | null>(null)
  const [academicYearId, setAcademicYearId] = useState("")
  const [gradeId, setGradeId] = useState("")
  const [sectionId, setSectionId] = useState("")
  const [rollNumber, setRollNumber] = useState("")
  const [admissionNumber, setAdmissionNumber] = useState("")
  const [parentSearch, setParentSearch] = useState("")
  const [parentResults, setParentResults] = useState<ParentListItem[]>([])
  const [parentProfileId, setParentProfileId] = useState("")
  const [relationshipType, setRelationshipType] = useState<"father" | "mother" | "guardian" | "grandparent" | "other">(
    "guardian",
  )
  const [portalAccess, setPortalAccess] = useState<PortalAccessMode>("both")
  const [placement, setPlacement] = useState<EnrollmentSectionPlacement | null>(null)
  const [capacityOverride, setCapacityOverride] = useState(false)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [pending, setPending] = useState(false)
  const submitKeyRef = useRef<string | null>(null)

  const loadDetail = useCallback(async () => {
    setLoading(true)
    try {
      const next = await getAdmissionApplication(applicationId)
      setDetail(next)
      setStudentDraft(studentDraftFromDetail(next))
      setAcademicYearId(next.academicYearId)
      setGradeId(next.gradeId)
      setAdmissionNumber("")
    } catch (e) {
      notifyApiFailure(e, "Could not load application.")
    } finally {
      setLoading(false)
    }
  }, [applicationId])

  useEffect(() => {
    void loadDetail()
  }, [loadDetail])

  useEffect(() => {
    void (async () => {
      try {
        const [yearRows, gradeRows] = await Promise.all([
          api<{ academicYears: AcademicYear[] }>("/academic-years"),
          api<{ grades: Grade[] }>("/grades"),
        ])
        setYears(yearRows.academicYears ?? [])
        setGrades(gradeRows.grades ?? [])
      } catch {
        /* optional */
      }
    })()
  }, [])

  useEffect(() => {
    if (!academicYearId) {
      setSections([])
      return
    }
    void api<{ sections: Section[] }>(`/sections?academicYearId=${encodeURIComponent(academicYearId)}`).then((res) => {
      setSections(res.sections ?? [])
    })
  }, [academicYearId])

  useEffect(() => {
    if (!sectionId || !academicYearId) {
      setPlacement(null)
      return
    }
    void getEnrollmentSectionPlacement(academicYearId, sectionId)
      .then(setPlacement)
      .catch(() => setPlacement(null))
  }, [sectionId, academicYearId])

  useEffect(() => {
    const handle = window.setTimeout(() => {
      const q = parentSearch.trim()
      if (q.length < 2) {
        setParentResults([])
        return
      }
      const params = new URLSearchParams({ page: "1", pageSize: "10", q })
      void api<{ parents: ParentListItem[] }>(`/parents?${params}`).then(
        (res) => setParentResults(res.parents ?? []),
        () => setParentResults([]),
      )
    }, 350)
    return () => window.clearTimeout(handle)
  }, [parentSearch])

  const sectionOptions = useMemo(
    () => sections.filter((s) => !gradeId || s.gradeId === gradeId),
    [sections, gradeId],
  )

  const selectedParent = parentResults.find((p) => p.id === parentProfileId)

  const enableStudentPortal = portalAccess === "student" || portalAccess === "both"
  const enableParentPortal = portalAccess === "parent" || portalAccess === "both"

  const submitEnrollment = async () => {
    if (!detail || !studentDraft) {
      return
    }
  if (!parentProfileId) {
      notifyApiFailure(new Error("Select a parent account."), "Select a parent account.")
      return
    }
    setPending(true)
    try {
      if (!submitKeyRef.current) {
        submitKeyRef.current =
          typeof crypto !== "undefined" && crypto.randomUUID
            ? crypto.randomUUID()
            : `enroll-${Date.now()}`
      }
      const clientSubmitKey = submitKeyRef.current
      const result = await enrollFromApplication(applicationId, {
        expectedStatusVersion: detail.statusVersion,
        clientSubmitKey,
        academicYearId,
        gradeId,
        sectionId,
        rollNumber: rollNumber.trim(),
        admissionNumber: admissionNumber.trim() || undefined,
        parentProfileId,
        relationshipType,
        enableStudentPortal,
        enableParentPortal,
        capacityOverride: placement?.isFull ? capacityOverride : undefined,
        student: {
          firstName: studentDraft.firstName.trim(),
          middleName: studentDraft.middleName.trim() || undefined,
          lastName: studentDraft.lastName.trim(),
          dateOfBirth: studentDraft.dateOfBirth,
          gender:
            studentDraft.gender === "female" ||
            studentDraft.gender === "male" ||
            studentDraft.gender === "other" ||
            studentDraft.gender === "prefer_not_to_say"
              ? studentDraft.gender
              : undefined,
          previousSchool: studentDraft.previousSchool.trim() || undefined,
          addressLine1: studentDraft.addressLine1.trim(),
          addressLine2: studentDraft.addressLine2.trim() || undefined,
          city: studentDraft.city.trim(),
          state: studentDraft.state.trim(),
          postalCode: studentDraft.postalCode.trim(),
          country: studentDraft.country.trim(),
        },
      })
      notifySuccess(`Enrolled ${result.student.displayName}.`)
      setConfirmOpen(false)
      onEnrolled()
    } catch (e) {
      notifyApiFailure(e, "Enrollment failed.")
    } finally {
      setPending(false)
    }
  }

  if (loading || !detail || !studentDraft) {
    return <p className="text-muted-foreground text-sm">Loading application…</p>
  }

  if (detail.status !== "accepted") {
    return (
      <p className="text-muted-foreground text-sm">
        Only accepted applications can be enrolled. Current status:{" "}
        <ApplicationStatusBadge status={detail.status} />
      </p>
    )
  }

  const applicantName = [detail.applicantFirstName, detail.applicantLastName].filter(Boolean).join(" ")
  const parentOnApplication = [detail.parentFirstName, detail.parentLastName].filter(Boolean).join(" ") || detail.parentName

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Original application</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-sm">
          <p>
            <span className="text-muted-foreground">Application:</span>{" "}
            <span className="font-mono">{detail.applicationNumber}</span>
          </p>
          <p>
            <span className="text-muted-foreground">Student (as submitted):</span> {applicantName}
          </p>
          <p>
            <span className="text-muted-foreground">DOB:</span> {formatDisplayDate(detail.dateOfBirth)}
          </p>
          <p>
            <span className="text-muted-foreground">Parent (on application):</span> {parentOnApplication ?? "—"}
          </p>
          <p>
            <span className="text-muted-foreground">Applied class:</span> {detail.gradeName ?? "—"} ·{" "}
            {detail.academicYearName ?? "—"}
          </p>
          {detail.address ? (
            <p>
              <span className="text-muted-foreground">Address:</span> {detail.address}
            </p>
          ) : null}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Student record to create</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2">
          <Field label="First name" value={studentDraft.firstName} onChange={(v) => setStudentDraft({ ...studentDraft, firstName: v })} />
          <Field label="Last name" value={studentDraft.lastName} onChange={(v) => setStudentDraft({ ...studentDraft, lastName: v })} />
          <Field label="Date of birth" type="date" value={studentDraft.dateOfBirth} onChange={(v) => setStudentDraft({ ...studentDraft, dateOfBirth: v })} />
          <Field label="Gender" value={studentDraft.gender} onChange={(v) => setStudentDraft({ ...studentDraft, gender: v })} placeholder="female / male / other" />
          <div className="sm:col-span-2">
            <Field label="Address line 1" value={studentDraft.addressLine1} onChange={(v) => setStudentDraft({ ...studentDraft, addressLine1: v })} />
          </div>
          <Field label="City" value={studentDraft.city} onChange={(v) => setStudentDraft({ ...studentDraft, city: v })} />
          <Field label="State" value={studentDraft.state} onChange={(v) => setStudentDraft({ ...studentDraft, state: v })} />
          <Field label="Postal code" value={studentDraft.postalCode} onChange={(v) => setStudentDraft({ ...studentDraft, postalCode: v })} />
          <Field label="Previous school" value={studentDraft.previousSchool} onChange={(v) => setStudentDraft({ ...studentDraft, previousSchool: v })} />
        </CardContent>
      </Card>

      {detail.documents && detail.documents.length > 0 ? (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Documents</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {detail.documents.map((doc) => (
              <DocumentRow
                key={doc.id}
                label={doc.label}
                applicationId={applicationId}
                documentId={doc.id}
                fileName={doc.fileName}
              />
            ))}
          </CardContent>
        </Card>
      ) : null}

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Academic assignment</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2">
          <NativeSelect
            label="Academic year"
            value={academicYearId}
            onChange={setAcademicYearId}
            options={years.map((y) => ({ value: y.id, label: academicYearSelectLabel(y) }))}
            placeholder="Select year"
          />
          <NativeSelect
            label="Class"
            value={gradeId}
            onChange={(v) => {
              setGradeId(v)
              setSectionId("")
            }}
            options={grades.map((g) => ({ value: g.id, label: g.name }))}
            placeholder="Select class"
          />
          <NativeSelect
            label="Section"
            value={sectionId}
            onChange={setSectionId}
            options={sectionOptions.map((s) => ({
              value: s.id,
              label: sectionSelectLabel(s, grades),
            }))}
            placeholder="Select section"
          />
          <Field label="Roll / admission number" value={rollNumber} onChange={setRollNumber} />
          <Field label="Admission number (optional)" value={admissionNumber} onChange={setAdmissionNumber} />
          {placement?.capacityConfigured ? (
            <CapacityBanner placement={placement} capacityOverride={capacityOverride} onOverride={setCapacityOverride} />
          ) : null}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Parent account</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <p className="text-muted-foreground text-xs">
            Search and manually select an existing parent account. Application contact details are not linked automatically.
          </p>
          <Input
            placeholder="Search parent by name, phone, or email"
            value={parentSearch}
            onChange={(e) => setParentSearch(e.target.value)}
          />
          <div className="max-h-40 space-y-1 overflow-y-auto rounded-md border p-2">
            {parentResults.length === 0 ? (
              <p className="text-muted-foreground text-xs">Type at least 2 characters to search.</p>
            ) : (
              parentResults.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  className={`hover:bg-muted w-full rounded px-2 py-1.5 text-left text-sm ${parentProfileId === p.id ? "bg-muted" : ""}`}
                  onClick={() => setParentProfileId(p.id)}
                >
                  <span className="font-medium">{p.fullName}</span>
                  <span className="text-muted-foreground block text-xs">
                    {p.parentNumber} · {p.phone}
                    {p.email ? ` · ${p.email}` : ""}
                  </span>
                </button>
              ))
            )}
          </div>
          <Button variant="outline" size="sm" nativeButton={false} render={<Link href="/parent-management/directory" target="_blank" />}>
            <IconExternalLink className="size-4" />
            Create parent in Parent Management
          </Button>
          <NativeSelect
            label="Relationship"
            value={relationshipType}
            onChange={(v) => setRelationshipType(v as typeof relationshipType)}
            options={[
              { value: "father", label: "Father" },
              { value: "mother", label: "Mother" },
              { value: "guardian", label: "Guardian" },
              { value: "grandparent", label: "Grandparent" },
              { value: "other", label: "Other" },
            ]}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Portal access</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {(
            [
              ["both", "Student and parent"],
              ["student", "Student only"],
              ["parent", "Parent only"],
              ["none", "Neither (activate later from student profile)"],
            ] as const
          ).map(([value, label]) => (
            <label key={value} className="flex items-center gap-2 text-sm">
              <input
                type="radio"
                name="portal-access"
                value={value}
                checked={portalAccess === value}
                onChange={() => setPortalAccess(value)}
              />
              {label}
            </label>
          ))}
        </CardContent>
      </Card>

      {detail.activity && detail.activity.length > 0 ? (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Application history</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            {detail.activity.map((entry) => (
              <div key={entry.id} className="border-b pb-2 last:border-0">
                <p>{entry.summary}</p>
                <p className="text-muted-foreground text-xs">
                  {formatDisplayDateTime(entry.createdAt)}
                  {entry.actorLabel ? ` · ${entry.actorLabel}` : ""}
                </p>
              </div>
            ))}
          </CardContent>
        </Card>
      ) : null}

      <Button
        type="button"
        className="w-full"
        onClick={() => {
          submitKeyRef.current = null
          setConfirmOpen(true)
        }}
      >
        Enroll student
      </Button>

      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title="Confirm enrollment"
        description={`Enroll ${studentDraft.firstName} ${studentDraft.lastName} in the selected class and section with parent ${selectedParent?.fullName ?? "(not selected)"}? Student portal: ${enableStudentPortal ? "Yes" : "No"}. Parent portal: ${enableParentPortal ? "Yes" : "No"}.`}
        confirmLabel="Enroll student"
        destructive={false}
        pending={pending}
        onConfirm={() => submitEnrollment()}
      />
    </div>
  )
}

function NativeSelect({
  label,
  value,
  onChange,
  options,
  placeholder,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  options: Array<{ value: string; label: string }>
  placeholder?: string
}) {
  return (
    <div className="space-y-1.5">
      <Label>{label}</Label>
      <select
        className="border-input bg-background h-9 w-full rounded-md border px-3 text-sm"
        value={value}
        onChange={(e) => onChange(e.target.value)}
      >
        {placeholder ? <option value="">{placeholder}</option> : null}
        {options.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
    </div>
  )
}

function Field({
  label,
  value,
  onChange,
  type = "text",
  placeholder,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  type?: string
  placeholder?: string
}) {
  return (
    <div className="space-y-1.5">
      <Label>{label}</Label>
      <Input type={type} value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
    </div>
  )
}

function DocumentRow({
  label,
  applicationId,
  documentId,
  fileName,
}: {
  label: string
  applicationId: string
  documentId: string
  fileName: string
}) {
  return (
    <div className="flex items-center justify-between gap-2 text-sm">
      <span>{label}</span>
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={() => {
          void getApplicationDocumentDownload(applicationId, documentId).then(
            (res) => window.open(res.url, "_blank", "noopener,noreferrer"),
            (e) => notifyApiFailure(e, "Could not download document."),
          )
        }}
      >
        <IconDownload className="size-4" />
        {fileName}
      </Button>
    </div>
  )
}

function CapacityBanner({
  placement,
  capacityOverride,
  onOverride,
}: {
  placement: EnrollmentSectionPlacement
  capacityOverride: boolean
  onOverride: (value: boolean) => void
}) {
  return (
    <div className="sm:col-span-2 space-y-2 rounded-md border border-amber-500/40 bg-amber-500/5 p-3 text-sm">
      <p>
        Capacity: {placement.occupied} / {placement.capacity} occupied · {placement.available} available
      </p>
      {placement.isFull ? (
        <label className="flex items-center gap-2">
          <Checkbox checked={capacityOverride} onCheckedChange={(v) => onOverride(v === true)} />
          Override section capacity for this enrollment
        </label>
      ) : null}
    </div>
  )
}