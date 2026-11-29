"use client"

import Link from "next/link"
import { useState } from "react"

import { Button } from "@/components/ui/button"
import { PasswordInput } from "@/components/password-input"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { api, type ApiFailure } from "@/lib/api"
import { homeForRole } from "@/lib/navigation"
import { useRouter } from "next/navigation"

export function TeacherRecoveryForm({ mode }: { mode: "forgot" | "reset" }) {
  const router = useRouter()
  const [step, setStep] = useState<"email" | "otp" | "password" | "done">(mode === "reset" ? "password" : "email")
  const [email, setEmail] = useState("")
  const [otp, setOtp] = useState("")
  const [password, setPassword] = useState("")
  const [confirm, setConfirm] = useState("")
  const [message, setMessage] = useState("")
  const [error, setError] = useState("")
  const [pending, setPending] = useState(false)
  const [cooldown, setCooldown] = useState(0)

  async function requestCode(event?: React.FormEvent) {
    event?.preventDefault()
    setPending(true)
    setError("")
    try {
      const result = await api<{ message: string }>("/teacher/forgot-password", {
        method: "POST",
        body: JSON.stringify({ email }),
      })
      setMessage(result.message)
      setStep("otp")
      setCooldown(60)
      const timer = window.setInterval(() => {
        setCooldown((value) => {
          if (value <= 1) {
            window.clearInterval(timer)
            return 0
          }
          return value - 1
        })
      }, 1000)
    } catch (caught) {
      setError((caught as ApiFailure).message)
    } finally {
      setPending(false)
    }
  }

  async function verify(event: React.FormEvent) {
    event.preventDefault()
    setPending(true)
    setError("")
    try {
      await api("/teacher/verify-reset-otp", {
        method: "POST",
        body: JSON.stringify({ email, otp }),
      })
      setStep("password")
    } catch (caught) {
      setError((caught as ApiFailure).message)
    } finally {
      setPending(false)
    }
  }

  async function save(event: React.FormEvent) {
    event.preventDefault()
    setPending(true)
    setError("")
    try {
      const result = await api<{ user: { mustChangePassword: boolean } }>("/teacher/reset-password", {
        method: "POST",
        body: JSON.stringify({ newPassword: password, confirmPassword: confirm }),
      })
      setStep("done")
      router.push(result.user.mustChangePassword ? "/account/password" : homeForRole("teacher"))
      router.refresh()
    } catch (caught) {
      setError((caught as ApiFailure).message)
    } finally {
      setPending(false)
    }
  }

  if (step === "done") {
    return <p className="text-sm text-muted-foreground">Password updated. Redirecting…</p>
  }

  if (step === "email") {
    return (
      <form className="flex flex-col gap-4" onSubmit={(event) => void requestCode(event)}>
        <TeacherRecoveryEmailFields
          email={email}
          setEmail={setEmail}
          error={error}
          pending={pending}
          submitLabel="Send code"
        />
        <Button variant="link" nativeButton={false} render={<Link href="/teacher/login" />} className="px-0">
          Back to sign-in
        </Button>
      </form>
    )
  }

  if (step === "otp") {
    return (
      <form className="flex flex-col gap-4" onSubmit={(event) => void verify(event)}>
        {message ? <p className="text-sm text-muted-foreground">{message}</p> : null}
        <div className="flex flex-col gap-2">
          <Label htmlFor="otp">Verification code</Label>
          <Input id="otp" inputMode="numeric" value={otp} onChange={(event) => setOtp(event.target.value)} required />
        </div>
        {error ? <p className="text-sm text-destructive">{error}</p> : null}
        <Button type="submit" disabled={pending}>
          {pending ? "Verifying…" : "Continue"}
        </Button>
        <Button type="button" variant="outline" disabled={pending || cooldown > 0} onClick={() => void requestCode()}>
          {cooldown > 0 ? `Resend in ${cooldown}s` : "Resend code"}
        </Button>
      </form>
    )
  }

  return (
    <form className="flex flex-col gap-4" onSubmit={(event) => void save(event)}>
      <div className="flex flex-col gap-2">
        <Label htmlFor="password">New password</Label>
        <PasswordInput id="password" value={password} onChange={(event) => setPassword(event.target.value)} required />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="confirm">Confirm password</Label>
        <PasswordInput id="confirm" value={confirm} onChange={(event) => setConfirm(event.target.value)} required />
      </div>
      {error ? <p className="text-sm text-destructive">{error}</p> : null}
      <Button type="submit" disabled={pending}>
        {pending ? "Saving…" : "Save password"}
      </Button>
    </form>
  )
}

function TeacherRecoveryEmailFields({
  email,
  setEmail,
  error,
  pending,
  submitLabel,
}: {
  email: string
  setEmail: (value: string) => void
  error: string
  pending: boolean
  submitLabel: string
}) {
  return (
    <>
      <div className="flex flex-col gap-2">
        <Label htmlFor="email">Work email</Label>
        <Input id="email" type="email" autoComplete="username" value={email} onChange={(event) => setEmail(event.target.value)} required />
      </div>
      {error ? <p className="text-sm text-destructive">{error}</p> : null}
      <Button type="submit" disabled={pending}>
        {pending ? "Sending…" : submitLabel}
      </Button>
    </>
  )
}