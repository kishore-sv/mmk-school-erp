"use client"

import { useCallback, useEffect, useState } from "react"

import { readApplicantToken } from "@/lib/applicant-session"
import { schoolApi } from "@/lib/api"

export function useApplicantProfile() {
  const [email, setEmail] = useState<string | null>(null)
  const [signedIn, setSignedIn] = useState(false)
  const [loading, setLoading] = useState(true)

  const refresh = useCallback(() => {
    if (!readApplicantToken()) {
      setEmail(null)
      setSignedIn(false)
      setLoading(false)
      return
    }

    setLoading(true)
    void schoolApi<{ email: string }>("/admissions/applicant/me")
      .then((profile) => {
        setEmail(profile.email)
        setSignedIn(true)
      })
      .catch(() => {
        setEmail(null)
        setSignedIn(false)
      })
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => {
    refresh()
  }, [refresh])

  return { email, signedIn, loading, refresh }
}