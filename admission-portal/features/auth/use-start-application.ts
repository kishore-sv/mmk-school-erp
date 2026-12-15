"use client"

import { useRouter } from "next/navigation"
import { useCallback } from "react"

import { readApplicantToken } from "@/lib/applicant-session"

import { useApplicantAuth } from "./applicant-auth"
import { useApplicantProfile } from "./use-applicant-profile"

export const NEW_APPLICATION_PATH = "/portal/applications/new"

export function useStartApplication() {
  const router = useRouter()
  const { openSignup } = useApplicantAuth()
  const { signedIn } = useApplicantProfile()

  return useCallback(() => {
    if (signedIn || readApplicantToken()) {
      router.push(NEW_APPLICATION_PATH)
      return
    }
    openSignup()
  }, [openSignup, router, signedIn])
}