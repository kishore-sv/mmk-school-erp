"use client"

import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { useCallback, useEffect } from "react"

import type { TransportTrackingScheduleType } from "@/features/transport/transport-tracking-copy"

const QUERY_KEY = "scheduleType"

let persistedTransportScheduleType: TransportTrackingScheduleType = "morning_pickup"

function parseScheduleTypeFromQuery(value: string | null): TransportTrackingScheduleType | null {
  if (value === "morning_pickup" || value === "afternoon_drop") {
    return value
  }
  return null
}

export function useTransportScheduleType() {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()

  const fromUrl = parseScheduleTypeFromQuery(searchParams.get(QUERY_KEY))
  const scheduleType = fromUrl ?? persistedTransportScheduleType

  useEffect(() => {
    if (fromUrl) {
      persistedTransportScheduleType = fromUrl
      return
    }
    const params = new URLSearchParams(searchParams.toString())
    params.set(QUERY_KEY, persistedTransportScheduleType)
    router.replace(`${pathname}?${params.toString()}`, { scroll: false })
  }, [fromUrl, pathname, router, searchParams])

  const setScheduleType = useCallback(
    (value: TransportTrackingScheduleType) => {
      persistedTransportScheduleType = value
      const params = new URLSearchParams(searchParams.toString())
      params.set(QUERY_KEY, value)
      router.replace(`${pathname}?${params.toString()}`, { scroll: false })
    },
    [pathname, router, searchParams],
  )

  return { scheduleType, setScheduleType }
}