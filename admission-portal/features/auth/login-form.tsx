"use client"

import { useRouter } from "next/navigation"
import { useState } from "react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { schoolApi } from "@/lib/api"
import { writeApplicantToken } from "@/lib/applicant-session"

type Props = {
  onSuccess?: () => void
  onSwitchToSignup?: () => void
}

export function LoginForm({ onSuccess, onSwitchToSignup }: Props) {
  const router = useRouter()
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [loading, setLoading] = useState(false)

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault()
    setLoading(true)
    try {
      const result = await schoolApi<{ token: string }>("/admissions/applicant/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password }),
      })
      writeApplicantToken(result.token)
      toast.success("Signed in.")
      if (onSuccess) {
        onSuccess()
      } else {
        router.replace("/portal")
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Sign in failed.")
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="space-y-4">
      <form className="space-y-4" onSubmit={onSubmit}>
        <div className="space-y-2">
          <Label htmlFor="login-email">Email</Label>
          <Input
            id="login-email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="login-password">Password</Label>
          <Input
            id="login-password"
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </div>
        <Button type="submit" disabled={loading} className="w-full">
          Sign in
        </Button>
      </form>
      <p className="text-muted-foreground text-center text-sm">
        New here?{" "}
        <button
          type="button"
          className="text-foreground underline-offset-4 hover:underline"
          onClick={onSwitchToSignup}
        >
          Create an account
        </button>
      </p>
    </div>
  )
}