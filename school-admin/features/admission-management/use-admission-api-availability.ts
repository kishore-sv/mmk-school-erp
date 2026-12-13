"use client"

import { useCallback, useEffect, useState } from "react"

import {
  isAdmissionApiUnavailable,
  probeAdmissionApplicationsApi,
  probeAdmissionEnquiriesApi,
} from "@/lib/admissions/api"

export function useAdmissionApiAvailability() {
  const [state, setState] = useState<"loading" | "available" | "unavailable">("loading")
  const [error, setError] = useState<string | null>(null)

  const refresh = useCallback(async () => {
    setError(null)
    setState("loading")
    try {
      const result = await probeAdmissionApplicationsApi()
      setState(result)
    } catch (e) {
      if (isAdmissionApiUnavailable(e)) {
        setState("unavailable")
        return
      }
      setError(e instanceof Error ? e.message : "Could not reach admission APIs.")
      setState("unavailable")
    }
  }, [])

  useEffect(() => {
    void refresh()
  }, [refresh])

  return { state, error, refresh }
}

export function useAdmissionEnquiriesApiAvailability() {
  const [state, setState] = useState<"loading" | "available" | "unavailable">("loading")
  const [error, setError] = useState<string | null>(null)

  const refresh = useCallback(async () => {
    setError(null)
    setState("loading")
    try {
      setState(await probeAdmissionEnquiriesApi())
    } catch (e) {
      if (isAdmissionApiUnavailable(e)) {
        setState("unavailable")
        return
      }
      setError(e instanceof Error ? e.message : "Could not reach enquiry APIs.")
      setState("unavailable")
    }
  }, [])

  useEffect(() => {
    void refresh()
  }, [refresh])

  return { state, error, refresh }
}