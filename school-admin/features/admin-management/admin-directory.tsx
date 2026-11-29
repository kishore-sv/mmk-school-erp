"use client"

import { useCallback, useEffect, useState } from "react"
import { IconPlus, IconRefresh } from "@tabler/icons-react"

import { ListEmptyState } from "@/components/list-empty-state"
import { StatusBadge } from "@/components/status-badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination"
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select"
import { Sheet, SheetContent, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { api } from "@/lib/api"
import { formatDisplayDate } from "@/lib/format-display-date"
import { notifyApiFailure, notifySuccess } from "@/lib/notify"

type AdminRow = {
  id: string
  fullName: string
  email: string
  status: string
  mustChangePassword: boolean
  isSuperAdmin: boolean
  mfaEnabled: boolean
  lastLoginAt: string | null
  createdAt: string
  role: { id: string | null; name: string | null } | null
}

type RoleOption = { id: string; name: string }

export function AdminDirectory() {
  const [admins, setAdmins] = useState<AdminRow[]>([])
  const [roles, setRoles] = useState<RoleOption[]>([])
  const [pagination, setPagination] = useState({ page: 1, pageSize: 20, total: 0, totalPages: 1 })
  const [search, setSearch] = useState("")
  const [debouncedSearch, setDebouncedSearch] = useState("")
  const [loading, setLoading] = useState(true)
  const [sheetOpen, setSheetOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const [createStep, setCreateStep] = useState<"form" | "verify">("form")
  const [otp, setOtp] = useState("")
  const [otpMessage, setOtpMessage] = useState("")
  const [otpCooldown, setOtpCooldown] = useState(0)
  const [form, setForm] = useState({ fullName: "", email: "", phone: "", roleId: "", initialPassword: "" })

  useEffect(() => {
    const handle = window.setTimeout(() => setDebouncedSearch(search.trim()), 350)
    return () => window.clearTimeout(handle)
  }, [search])

  const loadAdmins = useCallback(async () => {
    setLoading(true)
    try {
      const params = new URLSearchParams({
        page: String(pagination.page),
        pageSize: String(pagination.pageSize),
      })
      if (debouncedSearch) params.set("q", debouncedSearch)
      const result = await api<{ admins: AdminRow[]; pagination: typeof pagination }>(`/admins?${params.toString()}`)
      setAdmins(result.admins)
      setPagination(result.pagination)
    } catch (caught) {
      notifyApiFailure(caught, "Administrators could not be loaded")
    } finally {
      setLoading(false)
    }
  }, [debouncedSearch, pagination.page, pagination.pageSize])

  useEffect(() => {
    void loadAdmins()
  }, [loadAdmins])

  useEffect(() => {
    void api<{ roles: Array<{ id: string; name: string }> }>("/admin-roles?status=active&pageSize=100")
      .then((result) => setRoles(result.roles.map((row) => ({ id: row.id, name: row.name }))))
      .catch(() => setRoles([]))
  }, [])

  function resetCreateSheet() {
    setCreateStep("form")
    setOtp("")
    setOtpMessage("")
    setOtpCooldown(0)
    setForm({ fullName: "", email: "", phone: "", roleId: "", initialPassword: "" })
  }

  async function requestCreationOtp() {
    if (!form.fullName.trim() || !form.email.trim() || !form.roleId) {
      notifyApiFailure(new Error("Fill in name, email, and role."), "Check the form")
      return
    }
    setSaving(true)
    try {
      const result = await api<{ message: string }>("/admins/creation-otp", { method: "POST", body: JSON.stringify({}) })
      setOtpMessage(result.message)
      setCreateStep("verify")
      setOtpCooldown(60)
      const timer = window.setInterval(() => {
        setOtpCooldown((value) => {
          if (value <= 1) {
            window.clearInterval(timer)
            return 0
          }
          return value - 1
        })
      }, 1000)
    } catch (caught) {
      notifyApiFailure(caught, "Verification code could not be sent")
    } finally {
      setSaving(false)
    }
  }

  async function createAdmin() {
    if (!/^\d{6}$/.test(otp)) {
      notifyApiFailure(new Error("Invalid OTP"), "Enter the six-digit code from your email")
      return
    }
    setSaving(true)
    try {
      const payload: Record<string, string> = {
        fullName: form.fullName.trim(),
        email: form.email.trim(),
        roleId: form.roleId,
        otp,
      }
      if (form.phone.trim()) payload.phone = form.phone.trim()
      if (form.initialPassword.trim()) payload.initialPassword = form.initialPassword.trim()
      const result = await api<{ admin: { id: string }; initialPasswordDelivery: string }>("/admins", {
        method: "POST",
        body: JSON.stringify(payload),
      })
      notifySuccess("Administrator created. Welcome email delivery is not configured yet.")
      if (result.initialPasswordDelivery === "not_sent") {
        notifySuccess("Initial password was generated. In local development it is printed in the API server terminal only.")
      }
      setSheetOpen(false)
      resetCreateSheet()
      await loadAdmins()
    } catch (caught) {
      notifyApiFailure(caught, "The administrator could not be created")
    } finally {
      setSaving(false)
    }
  }

  async function resetPassword(id: string, email: string) {
    try {
      await api(`/admins/${id}/reset-password`, { method: "POST", body: JSON.stringify({}) })
      notifySuccess(`Password reset for ${email}. The administrator must sign in with the new password from the development log.`)
    } catch (caught) {
      notifyApiFailure(caught, "Password reset failed")
    }
  }

  async function toggleStatus(row: AdminRow) {
    if (row.isSuperAdmin) {
      notifyApiFailure(new Error("Protected"), "The super administrator cannot be deactivated here.")
      return
    }
    const next = row.status === "active" ? "disabled" : "active"
    try {
      await api(`/admins/${row.id}`, { method: "PATCH", body: JSON.stringify({ status: next }) })
      notifySuccess(next === "active" ? "Account activated" : "Account deactivated")
      await loadAdmins()
    } catch (caught) {
      notifyApiFailure(caught, "Status could not be updated")
    }
  }

  function statusLabel(row: AdminRow) {
    if (row.mustChangePassword && row.status === "active") return "Pending password change"
    if (row.status === "active") return "Active"
    if (row.status === "suspended") return "Suspended"
    if (row.status === "disabled") return "Inactive"
    return row.status
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="grid w-full max-w-sm gap-2">
          <Label htmlFor="admin-search">Search administrators</Label>
          <Input id="admin-search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Name or email" />
        </div>
        <Button onClick={() => setSheetOpen(true)}>
          <IconPlus className="size-4" />
          Create admin
        </Button>
      </div>
      {loading ? (
        <p className="text-muted-foreground text-sm">Loading administrators…</p>
      ) : admins.length === 0 ? (
        <ListEmptyState title="No administrators yet" description="Create a role first, then add administrators with that role." />
      ) : (
        <div className="overflow-x-auto rounded-lg border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Email</TableHead>
                <TableHead>Role</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>MFA</TableHead>
                <TableHead>Last login</TableHead>
                <TableHead>Created</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {admins.map((row) => (
                <TableRow key={row.id}>
                  <TableCell className="font-medium">{row.fullName}</TableCell>
                  <TableCell>{row.email}</TableCell>
                  <TableCell>{row.role?.name ?? "—"}</TableCell>
                  <TableCell>
                    <StatusBadge value={statusLabel(row)} />
                  </TableCell>
                  <TableCell>{row.mfaEnabled ? "Enabled" : "Not enabled"}</TableCell>
                  <TableCell>{row.lastLoginAt ? formatDisplayDate(row.lastLoginAt) : "—"}</TableCell>
                  <TableCell>{formatDisplayDate(row.createdAt)}</TableCell>
                  <TableCell className="space-x-2 text-right">
                    {!row.isSuperAdmin ? (
                      <>
                        <Button variant="outline" size="sm" onClick={() => void toggleStatus(row)}>
                          {row.status === "active" ? "Deactivate" : "Activate"}
                        </Button>
                        <Button variant="ghost" size="sm" onClick={() => void resetPassword(row.id, row.email)}>
                          <IconRefresh className="size-4" />
                          Reset password
                        </Button>
                      </>
                    ) : (
                      <span className="text-muted-foreground text-xs">Protected</span>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
      {pagination.totalPages > 1 ? (
        <Pagination>
          <PaginationContent>
            <PaginationItem>
              <PaginationPrevious
                aria-disabled={pagination.page <= 1 || loading}
                onClick={() => setPagination((state) => ({ ...state, page: Math.max(1, state.page - 1) }))}
              />
            </PaginationItem>
            <PaginationItem className="text-sm">
              Page {pagination.page} of {pagination.totalPages}
            </PaginationItem>
            <PaginationItem>
              <PaginationNext
                aria-disabled={pagination.page >= pagination.totalPages || loading}
                onClick={() => setPagination((state) => ({ ...state, page: Math.min(state.totalPages, state.page + 1) }))}
              />
            </PaginationItem>
          </PaginationContent>
        </Pagination>
      ) : null}

      <Sheet
        open={sheetOpen}
        onOpenChange={(open) => {
          setSheetOpen(open)
          if (!open) {
            resetCreateSheet()
          }
        }}
      >
        <SheetContent side="right" className="flex w-full flex-col gap-0 overflow-y-auto sm:max-w-md">
          <SheetHeader className="border-b px-6 py-4 pr-12">
            <SheetTitle>Create administrator</SheetTitle>
          </SheetHeader>
          <div className="grid gap-4 px-6 py-6">
            {createStep === "verify" ? (
              <div className="space-y-4">
                <p className="text-muted-foreground text-sm">
                  {otpMessage || "Enter the six-digit verification code sent to your super administrator email."}
                </p>
                <div className="grid gap-2">
                  <Label htmlFor="admin-otp">Verification code</Label>
                  <Input
                    id="admin-otp"
                    inputMode="numeric"
                    pattern="\d{6}"
                    maxLength={6}
                    value={otp}
                    onChange={(event) => setOtp(event.target.value.replace(/\D/g, "").slice(0, 6))}
                    autoComplete="one-time-code"
                  />
                </div>
                <Button type="button" variant="outline" disabled={saving || otpCooldown > 0} onClick={() => void requestCreationOtp()}>
                  {otpCooldown > 0 ? `Resend code (${otpCooldown}s)` : "Resend code"}
                </Button>
                <Button type="button" variant="ghost" className="w-full" onClick={() => setCreateStep("form")}>
                  Back to details
                </Button>
              </div>
            ) : null}
            {createStep === "form" ? (
            <>
            <div className="grid gap-2">
              <Label htmlFor="admin-name">Full name</Label>
              <Input id="admin-name" value={form.fullName} onChange={(event) => setForm((state) => ({ ...state, fullName: event.target.value }))} />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="admin-email">Email</Label>
              <Input id="admin-email" type="email" value={form.email} onChange={(event) => setForm((state) => ({ ...state, email: event.target.value }))} />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="admin-phone">Mobile number (optional)</Label>
              <Input id="admin-phone" value={form.phone} onChange={(event) => setForm((state) => ({ ...state, phone: event.target.value }))} />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="admin-role">Role</Label>
              <NativeSelect
                id="admin-role"
                className="w-full"
                value={form.roleId}
                onChange={(event) => setForm((state) => ({ ...state, roleId: event.target.value }))}
              >
                <NativeSelectOption value="">Choose role</NativeSelectOption>
                {roles.map((role) => (
                  <NativeSelectOption key={role.id} value={role.id}>
                    {role.name}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="admin-password">Initial password (optional)</Label>
              <Input
                id="admin-password"
                type="password"
                autoComplete="new-password"
                value={form.initialPassword}
                onChange={(event) => setForm((state) => ({ ...state, initialPassword: event.target.value }))}
                placeholder="Leave blank to generate securely"
              />
              <p className="text-muted-foreground text-xs">
                The account must change this password on first sign-in. Passwords are never returned in API responses or audit
                records. Welcome email is not implemented yet.
              </p>
            </div>
            </>
            ) : null}
          </div>
          <SheetFooter className="border-t px-6 pt-4 pb-6">
            {createStep === "form" ? (
              <Button className="w-full sm:w-auto" disabled={saving} onClick={() => void requestCreationOtp()}>
                Send verification code
              </Button>
            ) : (
              <Button className="w-full sm:w-auto" disabled={saving} onClick={() => void createAdmin()}>
                Create administrator
              </Button>
            )}
          </SheetFooter>
        </SheetContent>
      </Sheet>
    </div>
  )
}