"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"

import { ModuleScreen } from "@/components/module-screen"
import { PasswordInput } from "@/components/password-input"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { api, type ApiFailure } from "@/lib/api"

export default function ChangePasswordPage() {
  const router = useRouter()
  const [initialChange, setInitialChange] = useState<boolean | null>(null)
  const [currentPassword, setCurrentPassword] = useState("")
  const [newPassword, setNewPassword] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")
  const [error, setError] = useState("")
  const [pending, setPending] = useState(false)

  useEffect(() => {
    void api<{ user: { mustChangePassword: boolean } }>("/auth/me")
      .then((result) => setInitialChange(result.user.mustChangePassword))
      .catch(() => setInitialChange(false))
  }, [])

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    setPending(true)
    setError("")
    try {
      await api("/auth/change-password", {
        method: "POST",
        body: JSON.stringify({
          currentPassword: initialChange ? "" : currentPassword,
          newPassword,
          confirmPassword,
        }),
      })
      router.push("/dashboard")
      router.refresh()
    } catch (caught) {
      setError((caught as ApiFailure).message)
    } finally {
      setPending(false)
    }
  }

  const loadingProfile = initialChange === null

  return (
    <ModuleScreen
      title={initialChange ? "Choose a new password" : "Change password"}
      description={
        initialChange
          ? "Replace the initial password before the rest of School Admin is available. Use at least 8 characters with a letter and a number."
          : "Use at least 8 characters with a letter and a number. Existing sessions are replaced after the password changes."
      }
      crumbs={[{ label: "Dashboard", href: "/dashboard" }, { label: "Change password" }]}
    >
      <form className="flex max-w-md flex-col gap-4" onSubmit={(event) => void submit(event)}>
        {!initialChange ? (
          <div className="flex flex-col gap-2">
            <Label htmlFor="current">Current password</Label>
            <PasswordInput
              id="current"
              autoComplete="current-password"
              value={currentPassword}
              onChange={(event) => setCurrentPassword(event.target.value)}
              required
              disabled={loadingProfile}
            />
          </div>
        ) : null}
        <div className="flex flex-col gap-2">
          <Label htmlFor="next">New password</Label>
          <PasswordInput
            id="next"
            autoComplete="new-password"
            value={newPassword}
            onChange={(event) => setNewPassword(event.target.value)}
            required
            disabled={loadingProfile}
          />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="confirm">Confirm password</Label>
          <PasswordInput
            id="confirm"
            autoComplete="new-password"
            value={confirmPassword}
            onChange={(event) => setConfirmPassword(event.target.value)}
            required
            disabled={loadingProfile}
          />
        </div>
        {error ? <p className="text-sm text-destructive">{error}</p> : null}
        <Button type="submit" disabled={pending || loadingProfile}>
          {pending ? "Saving..." : "Save password"}
        </Button>
      </form>
    </ModuleScreen>
  )
}