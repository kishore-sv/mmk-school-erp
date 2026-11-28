"use client"

import Link from "next/link"
import { useCallback, useEffect, useMemo, useState } from "react"

import { ConfirmDialog } from "@/components/confirm-dialog"
import { StatusBadge } from "@/components/status-badge"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { academicYearSelectLabel } from "@/lib/academic-year-select-label"
import { api } from "@/lib/api"
import { formatDisplayDate } from "@/lib/format-display-date"
import { notifyApiFailure, notifySuccess } from "@/lib/notify"
import { IconArrowLeft } from "@tabler/icons-react"

import type { AcademicYear, Grade, Section } from "../student-management/student-types"
import { sectionSelectLabel } from "../student-management/student-types"
import { AddTeacherSheet } from "./add-teacher-sheet"
import type {
  ClassTeacherAssignment,
  PortalAccount,
  SectionAssignment,
  SubjectAssignment,
  TeacherDetail,
} from "./teacher-types"
import { employmentStatusLabels, employmentTypeLabels } from "./teacher-types"

type SubjectOption = { id: string; name: string; code: string }

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("")
}

function DetailRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="grid gap-0.5 sm:grid-cols-[minmax(8rem,12rem)_1fr] sm:gap-4">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="text-sm text-foreground">{value}</dd>
    </div>
  )
}

export function TeacherProfile({ teacherId }: { teacherId: string }) {
  const [teacher, setTeacher] = useState<TeacherDetail | null>(null)
  const [subjectAssignments, setSubjectAssignments] = useState<SubjectAssignment[]>([])
  const [sectionAssignments, setSectionAssignments] = useState<SectionAssignment[]>([])
  const [classTeacherAssignments, setClassTeacherAssignments] = useState<ClassTeacherAssignment[]>([])
  const [portalAccount, setPortalAccount] = useState<PortalAccount | null>(null)
  const [years, setYears] = useState<AcademicYear[]>([])
  const [grades, setGrades] = useState<Grade[]>([])
  const [sections, setSections] = useState<Section[]>([])
  const [subjects, setSubjects] = useState<SubjectOption[]>([])
  const [loading, setLoading] = useState(true)
  const [editOpen, setEditOpen] = useState(false)
  const [archiveOpen, setArchiveOpen] = useState(false)
  const [portalStatusOpen, setPortalStatusOpen] = useState<"active" | "disabled" | null>(null)
  const [resetPasswordOpen, setResetPasswordOpen] = useState(false)
  const [pending, setPending] = useState(false)

  const yearMap = useMemo(() => new Map(years.map((y) => [y.id, academicYearSelectLabel(y)])), [years])
  const gradeMap = useMemo(() => new Map(grades.map((g) => [g.id, g.name])), [grades])
  const sectionMap = useMemo(() => new Map(sections.map((s) => [s.id, sectionSelectLabel(s, grades)])), [sections, grades])
  const subjectMap = useMemo(() => new Map(subjects.map((s) => [s.id, s.name])), [subjects])

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const [detail, yearsResult, gradesResult, subjectsResult] = await Promise.all([
        api<{
          teacher: TeacherDetail
          subjectAssignments: SubjectAssignment[]
          sectionAssignments: SectionAssignment[]
          classTeacherAssignments: ClassTeacherAssignment[]
          portalAccount: PortalAccount | null
        }>(`/teachers/${teacherId}`),
        api<{ academicYears: AcademicYear[] }>("/academic-years"),
        api<{ grades: Grade[] }>("/grades"),
        api<{ subjects: SubjectOption[] }>("/subjects"),
      ])
      setTeacher(detail.teacher)
      setSubjectAssignments(detail.subjectAssignments)
      setSectionAssignments(detail.sectionAssignments)
      setClassTeacherAssignments(detail.classTeacherAssignments ?? [])
      setPortalAccount(detail.portalAccount)
      setYears(yearsResult.academicYears)
      setGrades(gradesResult.grades)
      setSubjects(subjectsResult.subjects)
      const yearIds = new Set([
        ...detail.subjectAssignments.map((a) => a.academicYearId),
        ...detail.sectionAssignments.map((a) => a.academicYearId),
        ...(detail.classTeacherAssignments ?? []).map((a) => a.academicYearId),
      ])
      const sectionLists = await Promise.all(
        [...yearIds].map((yearId) =>
          api<{ sections: Section[] }>(`/sections?academicYearId=${encodeURIComponent(yearId)}`).then((r) => r.sections),
        ),
      )
      setSections(sectionLists.flat())
    } catch (caught) {
      notifyApiFailure(caught, "Teacher profile could not be loaded")
    } finally {
      setLoading(false)
    }
  }, [teacherId])

  useEffect(() => {
    void load()
  }, [load])

  async function archiveTeacher() {
    setPending(true)
    try {
      await api(`/teachers/${teacherId}/archive`, { method: "POST", body: "{}" })
      notifySuccess("Teacher archived")
      setArchiveOpen(false)
      await load()
    } catch (caught) {
      notifyApiFailure(caught, "Teacher was not archived")
    } finally {
      setPending(false)
    }
  }

  async function setAccountStatus(status: "active" | "disabled") {
    setPending(true)
    try {
      await api(`/teachers/${teacherId}/portal-account`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      })
      notifySuccess(status === "active" ? "Portal account enabled" : "Portal account disabled")
      setPortalStatusOpen(null)
      await load()
    } catch (caught) {
      notifyApiFailure(caught, "Portal account was not updated")
    } finally {
      setPending(false)
    }
  }

  async function resetCredentials() {
    setPending(true)
    try {
      await api(`/teachers/${teacherId}/portal-account/reset`, { method: "POST", body: "{}" })
      notifySuccess("Password reset", "A new temporary password was issued. It is not shown here.")
      setResetPasswordOpen(false)
      await load()
    } catch (caught) {
      notifyApiFailure(caught, "Password was not reset")
    } finally {
      setPending(false)
    }
  }

  async function provisionAccount() {
    setPending(true)
    try {
      await api(`/teachers/${teacherId}/portal-account`, { method: "POST", body: "{}" })
      notifySuccess("Portal account created")
      await load()
    } catch (caught) {
      notifyApiFailure(caught, "Portal account was not created")
    } finally {
      setPending(false)
    }
  }

  if (loading) {
    return <p className="text-sm text-muted-foreground">Loading teacher profile…</p>
  }

  if (!teacher) {
    return <p className="text-sm text-muted-foreground">This teacher could not be found.</p>
  }

  const archived = teacher.status === "archived"

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-4">
          <Avatar size="lg" className="size-16">
            {teacher.photoUrl ? <AvatarImage src={teacher.photoUrl} alt="" /> : null}
            <AvatarFallback className="text-base">{initials(teacher.displayName)}</AvatarFallback>
          </Avatar>
          <div>
            <Button
              variant="link"
              className="h-auto p-0 text-muted-foreground"
              nativeButton={false}
              render={<Link href="/teacher-management/directory" />}
            >
              <IconArrowLeft data-icon="inline-start" />
              Back to directory
            </Button>
            <h2 className="font-heading text-xl font-semibold tracking-tight">{teacher.displayName}</h2>
            <p className="text-sm text-muted-foreground">
              {teacher.staffNumber} · {teacher.employeeId} · {teacher.designation}
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <StatusBadge value={teacher.status} />
              {teacher.departmentName ? (
                <span className="text-sm text-muted-foreground">{teacher.departmentName}</span>
              ) : null}
            </div>
          </div>
        </div>
        {!archived ? (
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => setEditOpen(true)}>
              Edit teacher
            </Button>
            <Button variant="destructive" onClick={() => setArchiveOpen(true)}>
              Archive teacher
            </Button>
          </div>
        ) : null}
      </div>

      <Tabs defaultValue="overview">
        <TabsList className="flex-wrap">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="personal">Personal</TabsTrigger>
          <TabsTrigger value="employment">Employment</TabsTrigger>
          <TabsTrigger value="assignments">Academic assignments</TabsTrigger>
          <TabsTrigger value="qualifications">Qualifications & notes</TabsTrigger>
          <TabsTrigger value="portal">Portal account</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="mt-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Overview</CardTitle>
            </CardHeader>
            <CardContent>
              <dl className="flex flex-col gap-3">
                <DetailRow label="Work email" value={teacher.workEmail} />
                <DetailRow label="Work phone" value={teacher.workPhone ?? "-"} />
                <DetailRow
                  label="Employment"
                  value={`${employmentTypeLabels[teacher.employmentType] ?? teacher.employmentType} · ${employmentStatusLabels[teacher.employmentStatus] ?? teacher.employmentStatus}`}
                />
                <DetailRow label="Joined" value={formatDisplayDate(teacher.joiningDate)} />
                <DetailRow label="Reporting manager" value={teacher.reportingManagerName ?? "-"} />
              </dl>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="personal" className="mt-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Personal details</CardTitle>
            </CardHeader>
            <CardContent>
              <dl className="flex flex-col gap-3">
                <DetailRow label="Date of birth" value={formatDisplayDate(teacher.dateOfBirth)} />
                <DetailRow label="Gender" value={teacher.gender ?? "-"} />
                <DetailRow label="Blood group" value={teacher.bloodGroup ?? "-"} />
                <DetailRow label="Personal email" value={teacher.personalEmail ?? "-"} />
                <DetailRow label="Personal phone" value={teacher.personalPhone ?? "-"} />
                <DetailRow label="Alternate phone" value={teacher.personalPhoneAlt ?? "-"} />
                <DetailRow
                  label="Emergency contact"
                  value={
                    teacher.emergencyContact.name
                      ? `${teacher.emergencyContact.name} (${teacher.emergencyContact.relationship ?? "-"}) · ${teacher.emergencyContact.phone ?? "-"}`
                      : "-"
                  }
                />
              </dl>
            </CardContent>
          </Card>
          <Card className="mt-4">
            <CardHeader>
              <CardTitle className="text-base">Address</CardTitle>
            </CardHeader>
            <CardContent>
              <dl className="flex flex-col gap-3">
                <DetailRow label="Line 1" value={teacher.address.line1} />
                <DetailRow label="Line 2" value={teacher.address.line2 ?? "-"} />
                <DetailRow label="City" value={teacher.address.city} />
                <DetailRow label="State" value={teacher.address.state} />
                <DetailRow label="Postal code" value={teacher.address.postalCode} />
                <DetailRow label="Country" value={teacher.address.country} />
              </dl>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="employment" className="mt-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Employment</CardTitle>
            </CardHeader>
            <CardContent>
              <dl className="flex flex-col gap-3">
                <DetailRow label="Employee ID" value={teacher.employeeId} />
                <DetailRow label="Staff number" value={teacher.staffNumber} />
                <DetailRow label="Designation" value={teacher.designation} />
                <DetailRow label="Department" value={teacher.departmentName ?? "-"} />
                <DetailRow
                  label="Employment type"
                  value={employmentTypeLabels[teacher.employmentType] ?? teacher.employmentType}
                />
                <DetailRow
                  label="Employment status"
                  value={employmentStatusLabels[teacher.employmentStatus] ?? teacher.employmentStatus}
                />
                <DetailRow label="Joining date" value={formatDisplayDate(teacher.joiningDate)} />
              </dl>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="assignments" className="mt-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Subject assignments</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              {subjectAssignments.length === 0 ? (
                <p className="text-sm text-muted-foreground">No subject assignments recorded.</p>
              ) : (
                subjectAssignments.map((row) => (
                  <SubjectAssignmentCard
                    key={row.id}
                    row={row}
                    yearMap={yearMap}
                    gradeMap={gradeMap}
                    sectionMap={sectionMap}
                    subjectMap={subjectMap}
                  />
                ))
              )}
            </CardContent>
          </Card>
          <Card className="mt-4">
            <CardHeader>
              <CardTitle className="text-base">Section links</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              {sectionAssignments.filter((r) => r.status === "active").length === 0 ? (
                <p className="text-sm text-muted-foreground">No section links recorded.</p>
              ) : (
                sectionAssignments
                  .filter((r) => r.status === "active")
                  .map((row) => (
                    <div key={row.id} className="rounded-md border p-3 text-sm">
                      <p className="font-medium">
                        {yearMap.get(row.academicYearId) ?? "Year"} · {gradeMap.get(row.gradeId) ?? "Grade"} ·{" "}
                        {sectionMap.get(row.sectionId) ?? "Section"}
                      </p>
                    </div>
                  ))
              )}
            </CardContent>
          </Card>
          <Card className="mt-4">
            <CardHeader>
              <CardTitle className="text-base">Class teacher</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              {classTeacherAssignments.filter((r) => r.status === "active").length === 0 ? (
                <p className="text-sm text-muted-foreground">No class teacher roles recorded.</p>
              ) : (
                classTeacherAssignments
                  .filter((r) => r.status === "active")
                  .map((row) => (
                    <div key={row.id} className="rounded-md border p-3 text-sm">
                      <p className="font-medium">
                        {yearMap.get(row.academicYearId) ?? "Year"} · {gradeMap.get(row.gradeId) ?? "Grade"} ·{" "}
                        {sectionMap.get(row.sectionId) ?? "Section"}
                      </p>
                      <p className="text-muted-foreground">Class teacher for this section</p>
                    </div>
                  ))
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="qualifications" className="mt-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Qualifications & notes</CardTitle>
            </CardHeader>
            <CardContent>
              <dl className="flex flex-col gap-3">
                <DetailRow label="Qualification" value={teacher.qualification ?? "-"} />
                <DetailRow label="Specialization" value={teacher.specialization ?? "-"} />
                <DetailRow
                  label="Years of experience"
                  value={teacher.yearsExperience != null ? String(teacher.yearsExperience) : "-"}
                />
                <DetailRow label="Internal notes" value={teacher.internalNotes ?? "-"} />
              </dl>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="portal" className="mt-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Teacher portal account</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              {portalAccount ? (
                <>
                  <dl className="flex flex-col gap-3">
                    <DetailRow label="Username" value={portalAccount.loginUsername} />
                    <DetailRow label="Status" value={<StatusBadge value={portalAccount.status} />} />
                    <DetailRow
                      label="Must change password"
                      value={portalAccount.mustChangePassword ? "Yes" : "No"}
                    />
                    <DetailRow
                      label="Last sign-in"
                      value={portalAccount.lastLoginAt ? new Date(portalAccount.lastLoginAt).toLocaleString() : "Never"}
                    />
                    <DetailRow
                      label="Provisioned"
                      value={new Date(portalAccount.provisionedAt).toLocaleString()}
                    />
                  </dl>
                  <p className="text-sm text-muted-foreground">
                    Temporary passwords are generated at provisioning and reset. They are never displayed here after
                    creation.
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {portalAccount.status === "active" ? (
                      <Button
                        variant="outline"
                        disabled={pending || archived}
                        onClick={() => setPortalStatusOpen("disabled")}
                      >
                        Disable account
                      </Button>
                    ) : (
                      <Button
                        variant="outline"
                        disabled={pending || archived}
                        onClick={() => setPortalStatusOpen("active")}
                      >
                        Enable account
                      </Button>
                    )}
                    <Button
                      variant="secondary"
                      disabled={pending || archived}
                      onClick={() => setResetPasswordOpen(true)}
                    >
                      Reset password
                    </Button>
                  </div>
                </>
              ) : (
                <>
                  <p className="text-sm text-muted-foreground">
                    No portal login exists for this teacher. Provisioning creates a username from their work email.
                  </p>
                  <Button disabled={pending || archived} onClick={() => void provisionAccount()}>
                    Provision portal account
                  </Button>
                </>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <ConfirmDialog
        open={archiveOpen}
        onOpenChange={setArchiveOpen}
        title="Archive teacher?"
        description={`${teacher.displayName} will be archived. Their portal account will be disabled.`}
        confirmLabel="Archive"
        pending={pending}
        onConfirm={archiveTeacher}
      />

      <ConfirmDialog
        open={portalStatusOpen === "disabled"}
        onOpenChange={(open) => {
          if (!open) {
            setPortalStatusOpen(null)
          }
        }}
        title="Disable portal account?"
        description={`${teacher.displayName} will not be able to sign in to the teacher portal until the account is enabled again.`}
        confirmLabel="Disable account"
        destructive
        pending={pending}
        onConfirm={() => void setAccountStatus("disabled")}
      />

      <ConfirmDialog
        open={portalStatusOpen === "active"}
        onOpenChange={(open) => {
          if (!open) {
            setPortalStatusOpen(null)
          }
        }}
        title="Enable portal account?"
        description={`Allow ${teacher.displayName} to sign in with username ${portalAccount?.loginUsername ?? teacher.workEmail}.`}
        confirmLabel="Enable account"
        destructive={false}
        pending={pending}
        onConfirm={() => void setAccountStatus("active")}
      />

      <ConfirmDialog
        open={resetPasswordOpen}
        onOpenChange={setResetPasswordOpen}
        title="Reset portal password?"
        description={`Issue a new temporary password for ${teacher.displayName}. The value is not shown in admin after reset.`}
        confirmLabel="Reset password"
        destructive={false}
        pending={pending}
        onConfirm={() => void resetCredentials()}
      />

      <AddTeacherSheet
        mode="edit"
        teacherId={teacherId}
        open={editOpen}
        onOpenChange={setEditOpen}
        onUpdated={() => void load()}
      />
    </div>
  )
}

function SubjectAssignmentCard({
  row,
  yearMap,
  gradeMap,
  sectionMap,
  subjectMap,
}: {
  row: SubjectAssignment
  yearMap: Map<string, string>
  gradeMap: Map<string, string>
  sectionMap: Map<string, string>
  subjectMap: Map<string, string>
}) {
  return (
    <div className="rounded-md border p-3 text-sm">
      <p className="font-medium">{subjectMap.get(row.subjectId) ?? "Subject"}</p>
      <p className="text-muted-foreground">
        {yearMap.get(row.academicYearId) ?? "Year"}
        {row.gradeId ? ` · ${gradeMap.get(row.gradeId) ?? "Grade"}` : ""}
        {row.sectionId ? ` · ${sectionMap.get(row.sectionId) ?? "Section"}` : ""}
      </p>
      <p className="text-muted-foreground">
        {row.isPrimary ? "Primary teacher · " : ""}
        Status: {row.status}
      </p>
    </div>
  )
}