"use client"

import Link from "next/link"
import { useCallback, useEffect, useState } from "react"

import { ConfirmDialog } from "@/components/confirm-dialog"
import { StatusBadge } from "@/components/status-badge"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { api } from "@/lib/api"
import { formatDisplayDate } from "@/lib/format-display-date"
import { notifyApiFailure, notifySuccess } from "@/lib/notify"
import { IconArrowLeft } from "@tabler/icons-react"

import type { LinkedStudentRow, ParentDetail, PortalAccount, RelationshipType } from "./parent-types"
import { relationshipLabels } from "./parent-types"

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

export function ParentProfile({ parentId }: { parentId: string }) {
  const [parent, setParent] = useState<ParentDetail | null>(null)
  const [linkedStudents, setLinkedStudents] = useState<LinkedStudentRow[]>([])
  const [portalAccount, setPortalAccount] = useState<PortalAccount | null>(null)
  const [loading, setLoading] = useState(true)
  const [archiveOpen, setArchiveOpen] = useState(false)
  const [portalStatusOpen, setPortalStatusOpen] = useState<"active" | "disabled" | null>(null)
  const [resetPasswordOpen, setResetPasswordOpen] = useState(false)
  const [editLinkId, setEditLinkId] = useState<string | null>(null)
  const [unlinkId, setUnlinkId] = useState<string | null>(null)
  const [relationshipEdit, setRelationshipEdit] = useState<RelationshipType>("guardian")
  const [primaryEdit, setPrimaryEdit] = useState(false)
  const [emergencyEdit, setEmergencyEdit] = useState(false)
  const [pending, setPending] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const result = await api<{
        parent: ParentDetail
        linkedStudents: LinkedStudentRow[]
        portalAccount: PortalAccount | null
      }>(`/parents/${parentId}`)
      setParent(result.parent)
      setLinkedStudents(result.linkedStudents)
      setPortalAccount(result.portalAccount)
    } catch (caught) {
      notifyApiFailure(caught, "Parent profile could not be loaded")
    } finally {
      setLoading(false)
    }
  }, [parentId])

  useEffect(() => {
    void load()
  }, [load])

  async function archiveParent() {
    setPending(true)
    try {
      await api(`/parents/${parentId}/archive`, { method: "POST", body: "{}" })
      notifySuccess("Parent archived")
      setArchiveOpen(false)
      await load()
    } catch (caught) {
      notifyApiFailure(caught, "Parent was not archived")
    } finally {
      setPending(false)
    }
  }

  async function setAccountStatus(status: "active" | "disabled") {
    setPending(true)
    try {
      await api(`/parents/${parentId}/portal-account`, {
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
      await api(`/parents/${parentId}/portal-account/reset`, { method: "POST", body: "{}" })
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
      await api(`/parents/${parentId}/portal-account`, { method: "POST", body: "{}" })
      notifySuccess("Portal account created")
      await load()
    } catch (caught) {
      notifyApiFailure(caught, "Portal account was not created")
    } finally {
      setPending(false)
    }
  }

  function openEditLink(row: LinkedStudentRow) {
    setEditLinkId(row.relationshipId)
    setRelationshipEdit(row.relationshipType)
    setPrimaryEdit(row.isPrimary)
    setEmergencyEdit(row.isEmergencyContact)
  }

  async function saveLinkEdit() {
    if (!editLinkId) {
      return
    }
    setPending(true)
    try {
      await api(`/parents/${parentId}/links/${editLinkId}`, {
        method: "PATCH",
        body: JSON.stringify({
          relationshipType: relationshipEdit,
          isPrimary: primaryEdit,
          isEmergencyContact: emergencyEdit,
        }),
      })
      notifySuccess("Student link updated")
      setEditLinkId(null)
      await load()
    } catch (caught) {
      notifyApiFailure(caught, "Student link was not updated")
    } finally {
      setPending(false)
    }
  }

  async function confirmUnlink() {
    if (!unlinkId) {
      return
    }
    setPending(true)
    try {
      await api(`/parents/${parentId}/links/${unlinkId}`, { method: "DELETE" })
      notifySuccess("Student unlinked")
      setUnlinkId(null)
      await load()
    } catch (caught) {
      notifyApiFailure(caught, "Student was not unlinked")
    } finally {
      setPending(false)
    }
  }

  if (loading) {
    return <p className="text-sm text-muted-foreground">Loading parent profile…</p>
  }

  if (!parent) {
    return <p className="text-sm text-muted-foreground">This parent could not be found.</p>
  }

  const archived = parent.status === "archived"
  const unlinkTarget = linkedStudents.find((row) => row.relationshipId === unlinkId)

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-4">
          <Avatar size="lg" className="size-16">
            {parent.photoUrl ? <AvatarImage src={parent.photoUrl} alt="" /> : null}
            <AvatarFallback className="text-base">{initials(parent.fullName)}</AvatarFallback>
          </Avatar>
          <div>
            <Button
              variant="link"
              className="h-auto p-0 text-muted-foreground"
              nativeButton={false}
              render={<Link href="/parent-management/directory" />}
            >
              <IconArrowLeft data-icon="inline-start" />
              Back to directory
            </Button>
            <h2 className="font-heading text-xl font-semibold tracking-tight">{parent.fullName}</h2>
            <p className="text-sm text-muted-foreground">{parent.parentNumber}</p>
            <div className="mt-2">
              <StatusBadge value={parent.status} />
            </div>
          </div>
        </div>
        {!archived ? (
          <Button variant="destructive" onClick={() => setArchiveOpen(true)}>
            Archive parent
          </Button>
        ) : null}
      </div>

      <Tabs defaultValue="overview">
        <TabsList className="flex-wrap">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="students">Linked students</TabsTrigger>
          <TabsTrigger value="contact">Contact & address</TabsTrigger>
          <TabsTrigger value="portal">Portal account</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="mt-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Overview</CardTitle>
            </CardHeader>
            <CardContent>
              <dl className="flex flex-col gap-3">
                <DetailRow label="Phone" value={parent.phone} />
                <DetailRow label="Email" value={parent.email ?? "-"} />
                <DetailRow label="Occupation" value={parent.occupation ?? "-"} />
                <DetailRow label="Date of birth" value={formatDisplayDate(parent.dateOfBirth)} />
                <DetailRow label="Gender" value={parent.gender ?? "-"} />
                <DetailRow label="Linked students" value={String(linkedStudents.length)} />
              </dl>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="students" className="mt-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Linked students</CardTitle>
            </CardHeader>
            <CardContent>
              {linkedStudents.length === 0 ? (
                <p className="text-sm text-muted-foreground">No active student links.</p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Student</TableHead>
                      <TableHead>Class</TableHead>
                      <TableHead>Relationship</TableHead>
                      <TableHead>Flags</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {linkedStudents.map((row) => (
                      <TableRow key={row.relationshipId}>
                        <TableCell>
                          <Link
                            href={`/student-management/directory/${row.student.id}`}
                            className="font-medium hover:underline"
                          >
                            {row.student.displayName}
                          </Link>
                          <span className="block text-xs text-muted-foreground">{row.student.studentNumber}</span>
                        </TableCell>
                        <TableCell>
                          {row.placement
                            ? `${row.placement.gradeName ?? ""} ${row.placement.sectionName ?? ""} · Roll ${row.placement.rollNumber}`
                            : "-"}
                        </TableCell>
                        <TableCell>{relationshipLabels[row.relationshipType]}</TableCell>
                        <TableCell className="text-sm text-muted-foreground">
                          {row.isPrimary ? "Primary · " : ""}
                          {row.isEmergencyContact ? "Emergency" : "-"}
                        </TableCell>
                        <TableCell className="text-right">
                          {!archived ? (
                            <div className="flex justify-end gap-2">
                              <Button variant="outline" size="sm" onClick={() => openEditLink(row)}>
                                Edit relationship
                              </Button>
                              <Button variant="ghost" size="sm" onClick={() => setUnlinkId(row.relationshipId)}>
                                Unlink
                              </Button>
                            </div>
                          ) : null}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="contact" className="mt-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Contact</CardTitle>
            </CardHeader>
            <CardContent>
              <dl className="flex flex-col gap-3">
                <DetailRow label="Phone" value={parent.phone} />
                <DetailRow label="Alternate phone" value={parent.phoneAlt ?? "-"} />
                <DetailRow label="Email" value={parent.email ?? "-"} />
              </dl>
            </CardContent>
          </Card>
          <Card className="mt-4">
            <CardHeader>
              <CardTitle className="text-base">Address</CardTitle>
            </CardHeader>
            <CardContent>
              <dl className="flex flex-col gap-3">
                <DetailRow label="Line 1" value={parent.address.line1 ?? "-"} />
                <DetailRow label="Line 2" value={parent.address.line2 ?? "-"} />
                <DetailRow label="City" value={parent.address.city ?? "-"} />
                <DetailRow label="State" value={parent.address.state ?? "-"} />
                <DetailRow label="Postal code" value={parent.address.postalCode ?? "-"} />
                <DetailRow label="Country" value={parent.address.country ?? "-"} />
              </dl>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="portal" className="mt-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Parent portal account</CardTitle>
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
                    Portal usernames use the school code and a unique number (for example GW-000242). Initial passwords use the
                    first linked child&apos;s date of birth (DDMMYYYY) and are not shown here after save or reset.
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
                    No portal login exists for this parent. Provisioning assigns a permanent school login username and requires at
                    least one linked student.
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
        title="Archive parent?"
        description={`${parent.fullName} will be archived and their portal account disabled.`}
        confirmLabel="Archive"
        pending={pending}
        onConfirm={archiveParent}
      />

      <ConfirmDialog
        open={portalStatusOpen === "disabled"}
        onOpenChange={(open) => {
          if (!open) {
            setPortalStatusOpen(null)
          }
        }}
        title="Disable portal account?"
        description={`${parent.fullName} will not be able to sign in until the account is enabled again.`}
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
        description={`Allow ${parent.fullName} to sign in with username ${portalAccount?.loginUsername ?? "their school portal username"}.`}
        confirmLabel="Enable account"
        destructive={false}
        pending={pending}
        onConfirm={() => void setAccountStatus("active")}
      />

      <ConfirmDialog
        open={resetPasswordOpen}
        onOpenChange={setResetPasswordOpen}
        title="Reset portal password?"
        description={`Issue a new temporary password for ${parent.fullName}.`}
        confirmLabel="Reset password"
        destructive={false}
        pending={pending}
        onConfirm={() => void resetCredentials()}
      />

      <ConfirmDialog
        open={unlinkId !== null}
        onOpenChange={(open) => {
          if (!open) {
            setUnlinkId(null)
          }
        }}
        title="Unlink student?"
        description={
          unlinkTarget
            ? `Remove the link between ${parent.fullName} and ${unlinkTarget.student.displayName}.`
            : "Remove this student link."
        }
        confirmLabel="Unlink"
        destructive
        pending={pending}
        onConfirm={confirmUnlink}
      />

      {editLinkId ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <Card className="w-full max-w-md">
            <CardHeader>
              <CardTitle className="text-base">Edit relationship</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              <div className="flex flex-col gap-2">
                <Label htmlFor="edit-relationship">Relationship</Label>
                <select
                  id="edit-relationship"
                  className="border-input bg-background h-9 w-full rounded-md border px-3 text-sm"
                  value={relationshipEdit}
                  onChange={(event) => setRelationshipEdit(event.target.value as RelationshipType)}
                >
                  {Object.entries(relationshipLabels).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </div>
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={primaryEdit} onChange={(event) => setPrimaryEdit(event.target.checked)} />
                Primary guardian
              </label>
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={emergencyEdit}
                  onChange={(event) => setEmergencyEdit(event.target.checked)}
                />
                Emergency contact
              </label>
              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => setEditLinkId(null)}>
                  Cancel
                </Button>
                <Button disabled={pending} onClick={() => void saveLinkEdit()}>
                  Save
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      ) : null}
    </div>
  )
}