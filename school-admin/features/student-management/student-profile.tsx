"use client"

import Link from "next/link"
import { useCallback, useEffect, useState } from "react"

import { ConfirmDialog } from "@/components/confirm-dialog"
import { StatusBadge } from "@/components/status-badge"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { api } from "@/lib/api"
import { notifyApiFailure, notifySuccess } from "@/lib/notify"
import { IconArrowLeft } from "@tabler/icons-react"

import { AddStudentSheet } from "./add-student-sheet"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import type { AcademicHistoryRow, GuardianRow, PortalAccount, StudentDetail } from "./student-types"

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("")
}

function formatDate(value: string) {
  return value || "-"
}

const relationshipLabels: Record<string, string> = {
  father: "Father",
  mother: "Mother",
  guardian: "Legal guardian",
  grandparent: "Grandparent",
  other: "Other",
}

function formatRelationship(type: string) {
  return relationshipLabels[type] ?? type.replaceAll("_", " ")
}

function DetailRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="grid gap-0.5 sm:grid-cols-[minmax(8rem,12rem)_1fr] sm:gap-4">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="text-sm text-foreground">{value}</dd>
    </div>
  )
}

export function StudentProfile({ studentId }: { studentId: string }) {
  const [student, setStudent] = useState<StudentDetail | null>(null)
  const [guardians, setGuardians] = useState<GuardianRow[]>([])
  const [portalAccount, setPortalAccount] = useState<PortalAccount | null>(null)
  const [academicHistory, setAcademicHistory] = useState<AcademicHistoryRow[]>([])
  const [loading, setLoading] = useState(true)
  const [archiveOpen, setArchiveOpen] = useState(false)
  const [editOpen, setEditOpen] = useState(false)
  const [portalStatusOpen, setPortalStatusOpen] = useState<"active" | "disabled" | null>(null)
  const [resetPasswordOpen, setResetPasswordOpen] = useState(false)
  const [pending, setPending] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const result = await api<{
        student: StudentDetail
        guardians: GuardianRow[]
        portalAccount: PortalAccount | null
        academicHistory: AcademicHistoryRow[]
      }>(`/students/${studentId}`)
      setStudent(result.student)
      setGuardians(result.guardians)
      setPortalAccount(result.portalAccount)
      setAcademicHistory(result.academicHistory ?? [])
    } catch (caught) {
      notifyApiFailure(caught, "Student profile could not be loaded")
    } finally {
      setLoading(false)
    }
  }, [studentId])

  useEffect(() => {
    void load()
  }, [load])

  async function archiveStudent() {
    setPending(true)
    try {
      const result = await api<{
        student: StudentDetail
        guardians: GuardianRow[]
        portalAccount: PortalAccount | null
      }>(`/students/${studentId}/archive`, { method: "POST", body: "{}" })
      setStudent(result.student)
      setGuardians(result.guardians)
      setPortalAccount(result.portalAccount)
      notifySuccess("Student archived")
      setArchiveOpen(false)
    } catch (caught) {
      notifyApiFailure(caught, "Student was not archived")
    } finally {
      setPending(false)
    }
  }

  async function setAccountStatus(status: "active" | "disabled") {
    setPending(true)
    try {
      await api(`/students/${studentId}/portal-account`, {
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
      await api(`/students/${studentId}/portal-account/reset`, { method: "POST", body: "{}" })
      notifySuccess("Password reset", "The initial DDMMYYYY password from date of birth applies again on next sign-in.")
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
      await api(`/students/${studentId}/portal-account`, { method: "POST", body: "{}" })
      notifySuccess("Portal account created")
      await load()
    } catch (caught) {
      notifyApiFailure(caught, "Portal account was not created")
    } finally {
      setPending(false)
    }
  }

  if (loading) {
    return <p className="text-sm text-muted-foreground">Loading student profile…</p>
  }

  if (!student) {
    return <p className="text-sm text-muted-foreground">This student could not be found.</p>
  }

  const archived = student.status === "archived"

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-4">
          <Avatar size="lg" className="size-16">
            {student.photoUrl ? <AvatarImage src={student.photoUrl} alt="" /> : null}
            <AvatarFallback className="text-base">{initials(student.displayName)}</AvatarFallback>
          </Avatar>
          <div>
            <Button
              variant="link"
              className="h-auto p-0 text-muted-foreground"
              nativeButton={false}
              render={<Link href="/student-management/directory" />}
            >
              <IconArrowLeft data-icon="inline-start" />
              Back to directory
            </Button>
            <h2 className="font-heading text-xl font-semibold tracking-tight">{student.displayName}</h2>
            <p className="text-sm text-muted-foreground">
              {student.studentNumber}
              {student.admissionNumber ? ` · Admission ${student.admissionNumber}` : ""}
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <StatusBadge value={student.status} />
              {student.placement ? (
                <span className="text-sm text-muted-foreground">
                  Roll {student.placement.rollNumber} · {student.gradeName} {student.sectionName} ·{" "}
                  {student.academicYearName}
                </span>
              ) : null}
            </div>
          </div>
        </div>
        {!archived ? (
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => setEditOpen(true)}>
              Edit student
            </Button>
            <Button variant="destructive" onClick={() => setArchiveOpen(true)}>
              Archive student
            </Button>
          </div>
        ) : null}
      </div>

      <Tabs defaultValue="overview">
        <TabsList className="flex-wrap">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="personal">Personal</TabsTrigger>
          <TabsTrigger value="academic">Academic</TabsTrigger>
          <TabsTrigger value="guardians">Parents/guardians</TabsTrigger>
          <TabsTrigger value="address">Address</TabsTrigger>
          <TabsTrigger value="portal">Portal account</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="mt-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Overview</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              <dl className="flex flex-col gap-3">
                <DetailRow label="Date of birth" value={formatDate(student.dateOfBirth)} />
                <DetailRow label="Gender" value={student.gender ?? "-"} />
                <DetailRow label="Blood group" value={student.bloodGroup ?? "-"} />
                <DetailRow label="Nationality" value={student.nationality ?? "-"} />
                <DetailRow label="Mother tongue" value={student.motherTongue ?? "-"} />
                <DetailRow
                  label="Primary parent/guardian"
                  value={
                    guardians.find((g) => g.isPrimary)?.fullName ??
                    guardians[0]?.fullName ??
                    "-"
                  }
                />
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
                <DetailRow label="Legal name" value={`${student.firstName} ${student.middleName ?? ""} ${student.lastName}`.replace(/\s+/g, " ").trim()} />
                <DetailRow label="Previous school" value={student.previousSchool ?? "-"} />
                {student.sensitive ? (
                  <>
                    <DetailRow label="Caste category" value={student.sensitive.casteCategory ?? "-"} />
                    <DetailRow label="Caste subcategory" value={student.sensitive.casteSubcategory ?? "-"} />
                    <DetailRow label="Community" value={student.sensitive.community ?? "-"} />
                  </>
                ) : null}
                {student.internalNotes ? (
                  <DetailRow label="Internal notes" value={student.internalNotes} />
                ) : null}
              </dl>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="academic" className="mt-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Academic placement</CardTitle>
            </CardHeader>
            <CardContent>
              <dl className="flex flex-col gap-3">
                <DetailRow label="Academic year" value={student.academicYearName ?? "-"} />
                <DetailRow label="Grade" value={student.gradeName ?? "-"} />
                <DetailRow label="Section" value={student.sectionName ?? "-"} />
                <DetailRow label="Roll number" value={student.placement?.rollNumber ?? "-"} />
                <DetailRow label="Enrollment status" value={student.placement?.status ?? "-"} />
              </dl>
            </CardContent>
          </Card>
          {academicHistory.length > 0 ? (
            <Card className="mt-4">
              <CardHeader>
                <CardTitle className="text-base">Academic history</CardTitle>
              </CardHeader>
              <CardContent className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Academic year</TableHead>
                      <TableHead>Class</TableHead>
                      <TableHead>Section</TableHead>
                      <TableHead>Roll no.</TableHead>
                      <TableHead>Outcome</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {academicHistory.map((row) => (
                      <TableRow key={row.academicYearId + row.rollNumber}>
                        <TableCell>{row.academicYearName}</TableCell>
                        <TableCell>{row.gradeName ?? "-"}</TableCell>
                        <TableCell>{row.sectionName ?? "-"}</TableCell>
                        <TableCell>{row.rollNumber}</TableCell>
                        <TableCell>
                          <StatusBadge value={row.outcome ?? row.enrollmentStatus} />
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          ) : null}
        </TabsContent>

        <TabsContent value="guardians" className="mt-4">
          <p className="mb-3 text-sm text-muted-foreground">{guardians.length} parent/guardian record(s)</p>
          <div className="flex flex-col gap-3">
            {guardians.map((guardian) => (
              <Card key={guardian.id}>
                <CardContent className="flex flex-col gap-2 pt-6">
                  <p className="font-medium">
                    {guardian.fullName}
                    {guardian.isPrimary ? (
                      <span className="ml-2 text-xs text-muted-foreground">(Primary)</span>
                    ) : null}
                  </p>
                  <p className="text-sm text-muted-foreground">{formatRelationship(guardian.relationshipType)}</p>
                  <dl className="flex flex-col gap-2">
                    <DetailRow label="Phone" value={guardian.phone} />
                    <DetailRow label="Alternate phone" value={guardian.phoneAlt ?? "-"} />
                    <DetailRow label="Email" value={guardian.email ?? "-"} />
                    <DetailRow label="Occupation" value={guardian.occupation ?? "-"} />
                    <DetailRow
                      label="Emergency contact"
                      value={guardian.isEmergencyContact ? "Yes" : "No"}
                    />
                  </dl>
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>

        <TabsContent value="address" className="mt-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Address</CardTitle>
            </CardHeader>
            <CardContent>
              <dl className="flex flex-col gap-3">
                <DetailRow label="Line 1" value={student.address.line1} />
                <DetailRow label="Line 2" value={student.address.line2 ?? "-"} />
                <DetailRow label="City" value={student.address.city} />
                <DetailRow label="State" value={student.address.state} />
                <DetailRow label="Postal code" value={student.address.postalCode} />
                <DetailRow label="Country" value={student.address.country} />
              </dl>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="portal" className="mt-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Student portal account</CardTitle>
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
                    Initial passwords use the student&apos;s date of birth as DDMMYYYY. Passwords are never displayed here after
                    provisioning or reset.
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
                    No portal login exists for this student. Provisioning assigns a permanent school login username (for example
                    GW-000241).
                  </p>
                  <Button disabled={pending || archived || !student.placement} onClick={() => void provisionAccount()}>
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
        title="Archive student?"
        description={`${student.displayName} will be archived. Their portal account will be disabled and enrollment marked archived.`}
        confirmLabel="Archive"
        pending={pending}
        onConfirm={archiveStudent}
      />

      <ConfirmDialog
        open={portalStatusOpen === "disabled"}
        onOpenChange={(open) => {
          if (!open) {
            setPortalStatusOpen(null)
          }
        }}
        title="Disable portal account?"
        description={`${student.displayName} will not be able to sign in to the student portal until the account is enabled again.`}
        confirmLabel="Disable account"
        destructive
        pending={pending}
        onConfirm={() => setAccountStatus("disabled")}
      />

      <ConfirmDialog
        open={portalStatusOpen === "active"}
        onOpenChange={(open) => {
          if (!open) {
            setPortalStatusOpen(null)
          }
        }}
        title="Enable portal account?"
        description={`Allow ${student.displayName} to sign in to the student portal with username ${portalAccount?.loginUsername ?? "their school portal username"}.`}
        confirmLabel="Enable account"
        destructive={false}
        pending={pending}
        onConfirm={() => setAccountStatus("active")}
      />

      <ConfirmDialog
        open={resetPasswordOpen}
        onOpenChange={setResetPasswordOpen}
        title="Reset portal password?"
        description={`The password for ${student.displayName} will be set to their date of birth as DDMMYYYY (for example 21072014). They must change it on next sign-in if that rule still applies.`}
        confirmLabel="Reset password"
        destructive={false}
        pending={pending}
        onConfirm={resetCredentials}
      />

      <AddStudentSheet
        mode="edit"
        studentId={studentId}
        open={editOpen}
        onOpenChange={setEditOpen}
        onUpdated={() => void load()}
      />
    </div>
  )
}