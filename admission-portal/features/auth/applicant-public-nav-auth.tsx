"use client"

import type { ReactNode } from "react"

import { SignInAuthLinkButton, SignUpAuthLinkButton } from "@/features/auth/applicant-auth"
import { ApplicantNavUserMenu } from "@/features/auth/applicant-nav-user"
import { useApplicantProfile } from "@/features/auth/use-applicant-profile"
import { cn } from "@/lib/utils"

type Props = {
  admissionsOpen: boolean
  signInClassName?: string
  signUpClassName?: string
  signUpLabel?: ReactNode
  className?: string
}

export function ApplicantPublicNavAuth({
  admissionsOpen,
  signInClassName,
  signUpClassName,
  signUpLabel = "Apply online",
  className,
}: Props) {
  const { email, signedIn, loading } = useApplicantProfile()

  if (loading) {
    return <div className={cn("h-8 w-[7.5rem]", className)} aria-hidden />
  }

  if (signedIn && email) {
    return (
      <div className={cn("flex items-center gap-2", className)}>
        <ApplicantNavUserMenu email={email} variant="compact" />
      </div>
    )
  }

  return (
    <div className={cn("flex items-center gap-2", className)}>
      <SignInAuthLinkButton className={signInClassName}>Sign in</SignInAuthLinkButton>
      {admissionsOpen ? (
        <SignUpAuthLinkButton className={signUpClassName}>{signUpLabel}</SignUpAuthLinkButton>
      ) : null}
    </div>
  )
}