"use client"

import { useState } from "react"

import { PortalSessionProvider, usePortalSession } from "@/components/portal-session-provider"
import { Button } from "@/components/ui/button"
import { PasswordInput } from "@/components/password-input"
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field"
import { api, type ApiFailure } from "@/lib/api"
import { homeForRole } from "@/lib/navigation"

function ChangePasswordForm() {
  const { user, reload } = usePortalSession()
  const [password, setPassword] = useState("")
  const [confirm, setConfirm] = useState("")
  const [error, setError] = useState("")
  const [pending, setPending] = useState(false)

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    setPending(true)
    setError("")
    try {
      await api("/change-password", {
        method: "POST",
        body: JSON.stringify({ newPassword: password, confirmPassword: confirm }),
      })
      await reload()
      window.location.assign(user ? homeForRole(user.role) : "/")
    } catch (caught) {
      setError((caught as ApiFailure).message)
    } finally {
      setPending(false)
    }
  }

  return (
    <AccountPasswordShell>
      <form className="mx-auto flex w-full max-w-sm flex-col gap-6" onSubmit={(event) => void submit(event)}>
        <p className="text-muted-foreground text-sm">
          Your school issued a temporary password. Choose a new password before opening the rest of the portal.
        </p>
        <FieldGroup>
          <Field>
            <FieldLabel htmlFor="password">New password</FieldLabel>
            <PasswordInput id="password" value={password} onChange={(event) => setPassword(event.target.value)} required />
          </Field>
          <Field>
            <FieldLabel htmlFor="confirm">Confirm password</FieldLabel>
            <PasswordInput id="confirm" value={confirm} onChange={(event) => setConfirm(event.target.value)} required />
          </Field>
          {error ? <p className="text-sm text-destructive">{error}</p> : null}
          <Field>
            <Button type="submit" disabled={pending}>
              {pending ? "Saving…" : "Save and continue"}
            </Button>
          </Field>
        </FieldGroup>
      </form>
    </AccountPasswordShell>
  )
}

function AccountPasswordShell({ children }: { children: React.ReactNode }) {
  return (
    <section className="flex min-h-svh flex-col items-center justify-center p-6">
      <div className="w-full max-w-lg space-y-6">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Change your password</h1>
        </div>
        {children}
      </div>
    </section>
  )
}

export default function AccountPasswordPage() {
  return (
    <PortalSessionProvider>
      <ChangePasswordForm />
    </PortalSessionProvider>
  )
}