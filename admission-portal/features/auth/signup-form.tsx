"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { useEffect, useState } from "react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { schoolApi } from "@/lib/api"
import { writeApplicantToken } from "@/lib/applicant-session"

const SIGNUP_STEP_KEY = "admission_signup_step"
const SIGNUP_EMAIL_KEY = "admission_signup_email"

type SignupStep = "email" | "verify"

export function SignupForm() {
  const router = useRouter()
  const [step, setStep] = useState<SignupStep>("email")
  const [email, setEmail] = useState("")
  const [otp, setOtp] = useState("")
  const [password, setPassword] = useState("")
  const [devOtpHint, setDevOtpHint] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    const savedStep = sessionStorage.getItem(SIGNUP_STEP_KEY)
    const savedEmail = sessionStorage.getItem(SIGNUP_EMAIL_KEY)
    if (savedStep === "verify" && savedEmail) {
      setStep("verify")
      setEmail(savedEmail)
    }
  }, [])

  function persistVerifyStep(address: string) {
    sessionStorage.setItem(SIGNUP_STEP_KEY, "verify")
    sessionStorage.setItem(SIGNUP_EMAIL_KEY, address)
    setStep("verify")
  }

  function clearSignupProgress() {
    sessionStorage.removeItem(SIGNUP_STEP_KEY)
    sessionStorage.removeItem(SIGNUP_EMAIL_KEY)
  }

  function backToEmail() {
    clearSignupProgress()
    setStep("email")
    setOtp("")
    setPassword("")
    setDevOtpHint(null)
  }

  async function requestOtp(event: React.FormEvent) {
    event.preventDefault()
    setLoading(true)
    setDevOtpHint(null)
    try {
      const normalized = email.trim().toLowerCase()
      const result = await schoolApi<{ devOnlyOtp?: string; message?: string }>(
        "/admissions/applicant/auth/signup/request-otp",
        {
          method: "POST",
          body: JSON.stringify({ email: normalized }),
        },
      )
      setEmail(normalized)
      if (result.devOnlyOtp) {
        setDevOtpHint(result.devOnlyOtp)
      }
      persistVerifyStep(normalized)
      toast.success("Enter the verification code we sent to your email.")
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not send verification code.")
    } finally {
      setLoading(false)
    }
  }

  async function resendOtp() {
    setLoading(true)
    setDevOtpHint(null)
    try {
      const result = await schoolApi<{ devOnlyOtp?: string }>("/admissions/applicant/auth/signup/request-otp", {
        method: "POST",
        body: JSON.stringify({ email }),
      })
      if (result.devOnlyOtp) {
        setDevOtpHint(result.devOnlyOtp)
      }
      toast.success("A new verification code has been sent.")
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not resend the code.")
    } finally {
      setLoading(false)
    }
  }

  async function completeSignup(event: React.FormEvent) {
    event.preventDefault()
    setLoading(true)
    try {
      const result = await schoolApi<{ token: string }>("/admissions/applicant/auth/register", {
        method: "POST",
        body: JSON.stringify({ email, password, otp: otp.trim() }),
      })
      writeApplicantToken(result.token)
      clearSignupProgress()
      toast.success("Account created.")
      router.replace("/portal")
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Sign up failed.")
    } finally {
      setLoading(false)
    }
  }

  return (
    <Card className="w-full max-w-md">
      <CardHeader>
        <CardTitle>Create your account</CardTitle>
        <CardDescription>
          {step === "email"
            ? "Verify your email with a one-time code, then choose a password."
            : `We sent a verification code to ${email}. Enter it below to finish sign-up.`}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <ol className="text-muted-foreground mb-6 flex gap-2 text-xs font-medium">
          <li className={step === "email" ? "text-foreground" : ""}>1. Email</li>
          <span aria-hidden>→</span>
          <li className={step === "verify" ? "text-foreground" : ""}>2. Verify & password</li>
        </ol>

        {step === "email" ? (
          <form className="space-y-4" onSubmit={requestOtp}>
            <div className="space-y-2">
              <Label htmlFor="signup-email">Email</Label>
              <Input
                id="signup-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
            <Button type="submit" disabled={loading} className="w-full">
              {loading ? "Sending code…" : "Send verification code"}
            </Button>
          </form>
        ) : (
          <form className="space-y-4" onSubmit={completeSignup}>
            <motionlessDevOtpBanner code={devOtpHint} onUse={() => setOtp(devOtpHint ?? "")} />
            <div className="space-y-2">
              <Label htmlFor="signup-otp">Verification code</Label>
              <Input
                id="signup-otp"
                inputMode="numeric"
                autoComplete="one-time-code"
                placeholder="6-digit code"
                maxLength={12}
                required
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\s/g, ""))}
              />
              <p className="text-muted-foreground text-xs">
                Check your inbox and spam folder. The code expires in a few minutes.
              </p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="signup-password">Password</Label>
              <Input
                id="signup-password"
                type="password"
                autoComplete="new-password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
            <Button type="submit" disabled={loading || otp.trim().length < 4} className="w-full">
              {loading ? "Creating account…" : "Create account"}
            </Button>
            <div className="flex flex-col gap-2 sm:flex-row">
              <Button type="button" variant="outline" className="flex-1" disabled={loading} onClick={() => void resendOtp()}>
                Resend code
              </Button>
              <Button type="button" variant="ghost" className="flex-1" disabled={loading} onClick={backToEmail}>
                Change email
              </Button>
            </div>
          </form>
        )}
        <p className="text-muted-foreground mt-4 text-center text-sm">
          Already registered?{" "}
          <Link href="/login" className="text-foreground underline-offset-4 hover:underline">
            Sign in
          </Link>
        </p>
      </CardContent>
    </Card>
  )
}

function motionlessDevOtpBanner({ code, onUse }: { code: string | null; onUse: () => void }) {
  if (!code) {
    return null
  }
  return (
    <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-950 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-100">
      <p className="font-medium">Development email preview</p>
      <p className="mt-1 text-xs opacity-90">
        Your code is <span className="font-mono font-semibold tracking-widest">{code}</span> (also logged by the worker).
      </p>
      <Button type="button" variant="link" className="h-auto p-0 text-xs" onClick={onUse}>
        Fill code into the field
      </Button>
    </div>
  )
}