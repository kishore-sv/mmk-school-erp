"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { useState } from "react"
import { IconBell, IconLogout } from "@tabler/icons-react"

import { usePortalSession, type LinkedChild } from "@/components/portal-session-provider"
import { PasswordInput } from "@/components/password-input"
import { PortalEmptyState } from "@/components/portal-empty-state"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Skeleton } from "@/components/ui/skeleton"
import { api, type ApiFailure } from "@/lib/api"
import { loginForRole } from "@/lib/navigation"
import { notifySuccess } from "@/lib/notify"
import { parentAvatarGradientStyle } from "@/lib/parent-avatar-gradient"
import { cn } from "cn"

const ROLE_LABEL: Record<"teacher" | "student" | "parent", string> = {
  teacher: "Teacher",
  student: "Student",
  parent: "Parent",
}

function SettingsRow({ label, value }: { label: string; value: string | null | undefined }) {
  if (!value?.trim()) {
    return null
  }
  return (
    <div className="flex flex-col gap-0.5 border-b py-3 text-sm last:border-0 sm:flex-row sm:items-center sm:justify-between">
      <span className="text-muted-foreground">{label}</span>
      <span className="font-medium">{value}</span>
    </div>
  )
}

function childDetail(child: LinkedChild) {
  return [child.classLabel, child.sectionLabel].filter(Boolean).join(" · ") || "Linked student"
}

function ChildPickerRow({
  child,
  selected,
  onSelect,
  pending,
}: {
  child: LinkedChild
  selected: boolean
  onSelect: () => void
  pending: boolean
}) {
  return (
    <button
      type="button"
      disabled={pending || selected}
      onClick={onSelect}
      className={cn(
        "flex w-full items-center gap-3 rounded-lg border p-3 text-left transition-colors",
        selected ? "border-primary bg-primary/5" : "hover:bg-muted/50",
      )}
    >
      <Avatar className="size-10 rounded-lg">
        <AvatarImage src={child.photoUrl ?? undefined} alt={child.displayName} />
        <AvatarFallback className="rounded-lg text-xs">
          {child.displayName
            .split(/\s+/)
            .map((part) => part[0])
            .join("")
            .slice(0, 2)
            .toUpperCase() || "ST"}
        </AvatarFallback>
      </Avatar>
      <div className="min-w-0 flex-1">
        <p className="truncate font-medium">{child.displayName}</p>
        <p className="text-muted-foreground truncate text-xs">{childDetail(child)}</p>
      </div>
      {selected ? <span className="text-primary text-xs font-medium">Active</span> : null}
    </button>
  )
}

function ChangePasswordCard() {
  const { user, reload } = usePortalSession()
  const [currentPassword, setCurrentPassword] = useState("")
  const [newPassword, setNewPassword] = useState("")
  const [confirm, setConfirm] = useState("")
  const [error, setError] = useState("")
  const [pending, setPending] = useState(false)

  if (!user) {
    return null
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    setPending(true)
    setError("")
    try {
      await api("/change-password", {
        method: "POST",
        body: JSON.stringify({
          currentPassword,
          newPassword,
          confirmPassword: confirm,
        }),
      })
      await reload()
      setCurrentPassword("")
      setNewPassword("")
      setConfirm("")
      notifySuccess("Password updated", "Your new password is in effect for this portal.")
    } catch (caught) {
      setError((caught as ApiFailure).message)
    } finally {
      setPending(false)
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Password</CardTitle>
        <CardDescription>
          Use at least 8 characters with a letter and a number.{" "}
          {user.role === "teacher" ? (
            <Link href="/teacher/forgot-password" className="text-foreground underline-offset-4 hover:underline">
              Reset via email
            </Link>
          ) : (
            "Contact the school office if you are locked out."
          )}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form className="max-w-md space-y-4" onSubmit={(event) => void submit(event)}>
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="current-password">Current password</FieldLabel>
              <PasswordInput
                id="current-password"
                autoComplete="current-password"
                value={currentPassword}
                onChange={(event) => setCurrentPassword(event.target.value)}
                required
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="new-password">New password</FieldLabel>
              <PasswordInput
                id="new-password"
                autoComplete="new-password"
                value={newPassword}
                onChange={(event) => setNewPassword(event.target.value)}
                required
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="confirm-password">Confirm new password</FieldLabel>
              <PasswordInput
                id="confirm-password"
                autoComplete="new-password"
                value={confirm}
                onChange={(event) => setConfirm(event.target.value)}
                required
              />
            </Field>
            {error ? <p className="text-sm text-destructive">{error}</p> : null}
            <Field>
              <Button type="submit" disabled={pending}>
                {pending ? "Saving…" : "Update password"}
              </Button>
            </Field>
          </FieldGroup>
        </form>
      </CardContent>
    </Card>
  )
}

export function PortalSettingsView({
  role,
  title,
  description,
}: {
  role: "teacher" | "student" | "parent"
  title: string
  description: string
}) {
  const router = useRouter()
  const { user, ready, selectChild } = usePortalSession()
  const [childPending, setChildPending] = useState(false)

  if (!ready) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-64 w-full" />
      </div>
    )
  }

  if (!user || user.role !== role) {
    return <PortalEmptyState title="Sign in required" description="Open this page after signing in to the portal." />
  }

  const children = user.linkedChildren ?? []
  const selectedChild = user.selectedStudent ?? children[0] ?? null
  const notificationsHref = role === "parent" ? "/parent/notifications" : role === "student" ? "/student/notifications" : null

  async function logout() {
    await api("/logout", { method: "POST" }).catch(() => undefined)
    router.push(loginForRole(role))
    router.refresh()
  }

  async function pickChild(studentId: string) {
    setChildPending(true)
    try {
      await selectChild(studentId)
      notifySuccess("Active child updated", "Other pages now use this child’s records.")
    } finally {
      setChildPending(false)
    }
  }

  const isParent = user.role === "parent"
  const avatarFallbackStyle = isParent ? parentAvatarGradientStyle(user.entityId) : undefined
  const initials = isParent
    ? user.displayName.trim().charAt(0).toUpperCase() || "P"
    : user.displayName
        .split(/\s+/)
        .map((part) => part[0])
        .join("")
        .slice(0, 2)
        .toUpperCase()

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        <p className="text-muted-foreground mt-1 text-sm">{description}</p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Account</CardTitle>
            <CardDescription>School-issued portal sign-in for {user.schoolName}.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center gap-3">
              <Avatar className="size-12">
                <AvatarImage src={isParent ? undefined : (user.profilePhotoUrl ?? undefined)} alt={user.displayName} />
                <AvatarFallback
                  className={cn(isParent && "border-0 font-semibold text-white")}
                  style={avatarFallbackStyle}
                >
                  {initials}
                </AvatarFallback>
              </Avatar>
              <div>
                <p className="font-medium">{user.displayName}</p>
                <p className="text-muted-foreground text-sm">{user.subtitle}</p>
              </div>
            </div>
            <SettingsRow label="Portal role" value={ROLE_LABEL[user.role]} />
            <SettingsRow label="Sign-in username" value={user.loginUsername} />
            <SettingsRow label="School" value={user.schoolName} />
            <SettingsRow label="School code" value={user.schoolCode} />
          </CardContent>
        </Card>

        {role === "parent" && children.length > 0 ? (
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Active child</CardTitle>
              <CardDescription>
                Timetable, attendance, fees, and results follow the child you select here and in the sidebar.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              {children.map((child) => (
                <ChildPickerRow
                  key={child.studentId}
                  child={child}
                  selected={selectedChild?.studentId === child.studentId}
                  pending={childPending}
                  onSelect={() => void pickChild(child.studentId)}
                />
              ))}
            </CardContent>
          </Card>
        ) : (
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Notifications</CardTitle>
              <CardDescription>
                {notificationsHref
                  ? "Alerts from the school appear on your notifications page. Channel preferences (email, SMS, push) are managed by the school for now."
                  : "School alerts and announcements are delivered by your school. Channel preferences are not configurable in the teacher portal yet."}
              </CardDescription>
            </CardHeader>
            <CardContent>
              {notificationsHref ? (
                <Button variant="outline" nativeButton={false} className="gap-2" render={<Link href={notificationsHref} />}>
                  <IconBell className="size-4" />
                  Open notifications
                </Button>
              ) : null}
            </CardContent>
          </Card>
        )}
      </div>

      {role === "parent" && children.length > 0 ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Notifications</CardTitle>
            <CardDescription>
              Alerts from the school appear on your notifications page. Channel preferences are managed by the school for now.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button variant="outline" nativeButton={false} className="gap-2" render={<Link href="/parent/notifications" />}>
              <IconBell className="size-4" />
              Open notifications
            </Button>
          </CardContent>
        </Card>
      ) : null}

      <ChangePasswordCard />

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Session</CardTitle>
          <CardDescription>Sign out on shared or public devices when you are finished.</CardDescription>
        </CardHeader>
        <CardContent>
          <Button type="button" variant="outline" className="gap-2" onClick={() => void logout()}>
            <IconLogout className="size-4" />
            Sign out
          </Button>
        </CardContent>
      </Card>
    </div>
  )
}