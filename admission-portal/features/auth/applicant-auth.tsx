"use client"

import { useRouter, useSearchParams } from "next/navigation"
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react"

import { buttonVariants } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import type { PortalThemeTokens } from "@/lib/admission-types"
import type { PublicSiteTheme } from "@/lib/public-site"
import { themeStyleProps } from "@/lib/public-site/theme"
import { cn } from "@/lib/utils"

import { LoginForm } from "./login-form"
import { SignupForm } from "./signup-form"

type AuthTheme = PortalThemeTokens | PublicSiteTheme

type AuthMode = "login" | "signup"

type ApplicantAuthContextValue = {
  openLogin: () => void
  openSignup: () => void
  close: () => void
}

const ApplicantAuthContext = createContext<ApplicantAuthContextValue | null>(null)

export function useApplicantAuth() {
  const ctx = useContext(ApplicantAuthContext)
  if (!ctx) {
    throw new Error("useApplicantAuth must be used within ApplicantAuthProvider")
  }
  return ctx
}

function useApplicantAuthOptional() {
  return useContext(ApplicantAuthContext)
}

export function ApplicantAuthProvider({
  children,
  theme,
}: {
  children: ReactNode
  theme?: AuthTheme
}) {
  const dialogThemeStyle = theme ? themeStyleProps(theme) : undefined
  const router = useRouter()
  const searchParams = useSearchParams()
  const [mode, setMode] = useState<AuthMode | null>(null)
  const [redirectPath, setRedirectPath] = useState("/portal")

  const close = useCallback(() => setMode(null), [])

  const openLogin = useCallback(() => setMode("login"), [])
  const openSignup = useCallback(() => setMode("signup"), [])

  useEffect(() => {
    const auth = searchParams.get("auth")
    const next = searchParams.get("next")
    if (next?.startsWith("/portal")) {
      setRedirectPath(next)
    }
    if (auth === "login" || auth === "signup") {
      setMode(auth)
      const params = new URLSearchParams(searchParams.toString())
      params.delete("auth")
      const query = params.toString()
      router.replace(query ? `?${query}` : "/", { scroll: false })
    }
  }, [router, searchParams])

  const onAuthSuccess = useCallback(() => {
    setMode(null)
    router.push(redirectPath)
  }, [redirectPath, router])

  const value = useMemo(
    () => ({ openLogin, openSignup, close }),
    [close, openLogin, openSignup],
  )

  return (
    <ApplicantAuthContext.Provider value={value}>
      {children}
      <Dialog open={mode === "login"} onOpenChange={(open) => !open && close()}>
        <DialogContent className="sm:max-w-md" style={dialogThemeStyle}>
          <DialogHeader>
            <DialogTitle>Sign in</DialogTitle>
            <DialogDescription>Access your applications, queries, and payment history.</DialogDescription>
          </DialogHeader>
          <LoginForm
            onSuccess={onAuthSuccess}
            onSwitchToSignup={() => setMode("signup")}
          />
        </DialogContent>
      </Dialog>
      <Dialog open={mode === "signup"} onOpenChange={(open) => !open && close()}>
        <DialogContent className="sm:max-w-md" style={dialogThemeStyle}>
          <DialogHeader>
            <DialogTitle>Create your account</DialogTitle>
            <DialogDescription>
              Verify your email with a one-time code, then choose a password to apply online.
            </DialogDescription>
          </DialogHeader>
          <SignupForm onSuccess={onAuthSuccess} onSwitchToLogin={() => setMode("login")} />
        </DialogContent>
      </Dialog>
    </ApplicantAuthContext.Provider>
  )
}

type AuthButtonProps = {
  className?: string
  children: ReactNode
}

export function SignInAuthLinkButton({ className, children }: AuthButtonProps) {
  const auth = useApplicantAuthOptional()
  if (!auth) {
    return null
  }
  return (
    <button
      type="button"
      className={cn(buttonVariants({ variant: "outline", size: "sm" }), className)}
      onClick={auth.openLogin}
    >
      {children}
    </button>
  )
}

export function SignUpAuthLinkButton({ className, children }: AuthButtonProps) {
  const auth = useApplicantAuthOptional()
  if (!auth) {
    return null
  }
  return (
    <button
      type="button"
      className={cn(buttonVariants({ size: "sm" }), className)}
      onClick={auth.openSignup}
    >
      {children}
    </button>
  )
}