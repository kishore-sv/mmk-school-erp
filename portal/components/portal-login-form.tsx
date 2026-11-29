"use client"

import Link from "next/link"
import { useState } from "react"

import { Button } from "@/components/ui/button"
import { PasswordInput } from "@/components/password-input"
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { api, type ApiFailure } from "@/lib/api"
import { homeForRole } from "@/lib/navigation"

export function PortalLoginForm({
  role,
  usernameLabel = "Username",
  usernameType = "text",
  forgotHref,
}: {
  role: "teacher" | "student" | "parent"
  usernameLabel?: string
  usernameType?: "text" | "email"
  forgotHref?: string
}) {
  const [username, setUsername] = useState("")
  const [password, setPassword] = useState("")
  const [error, setError] = useState("")
  const [pending, setPending] = useState(false)

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    setPending(true)
    setError("")
    try {
      const result = await api<{ user: { mustChangePassword: boolean } }>("/login", {
        method: "POST",
        body: JSON.stringify({ username, password, role }),
      })
      const destination = result.user.mustChangePassword ? "/account/password" : homeForRole(role)
      // Full navigation so middleware picks up Set-Cookie from the login response.
      window.location.assign(destination)
    } catch (caught) {
      setError((caught as ApiFailure).message)
    } finally {
      setPending(false)
    }
  }

  return (
    <form className="flex flex-col gap-6" onSubmit={(event) => void submit(event)}>
      <FieldGroup>
        <Field>
          <FieldLabel htmlFor="username">{usernameLabel}</FieldLabel>
          <Input
            id="username"
            type={usernameType}
            autoComplete="username"
            value={username}
            onChange={(event) => setUsername(event.target.value)}
            required
          />
        </Field>
        <Field>
          <FieldLabel htmlFor="password">Password</FieldLabel>
          <PasswordInput
            id="password"
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            required
          />
        </Field>
        {error ? <p className="text-sm text-destructive">{error}</p> : null}
        <Field>
          <Button type="submit" disabled={pending}>
            {pending ? "Signing in…" : "Sign in"}
          </Button>
        </Field>
        {forgotHref ? (
          <Button variant="link" nativeButton={false} render={<Link href={forgotHref} />} className="px-0">
            Forgot password
          </Button>
        ) : null}
      </FieldGroup>
    </form>
  )
}