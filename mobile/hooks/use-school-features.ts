import { useCallback, useEffect, useState } from "react"

import { mobileLinkEnabled } from "../lib/entitlements"
import { getCachedSchoolFeatures } from "../lib/school-features"
import { fetchSchoolFeatures } from "../services/features/school-features-api"
import type { PortalRole } from "../types/portal"

export function useSchoolFeatures(role: PortalRole) {
  const [ready, setReady] = useState(() => getCachedSchoolFeatures() !== null)
  const [tick, setTick] = useState(0)

  useEffect(() => {
    let cancelled = false
    void fetchSchoolFeatures()
      .then(() => {
        if (!cancelled) {
          setReady(true)
          setTick((value) => value + 1)
        }
      })
      .catch(() => {
        if (!cancelled) {
          setReady(true)
        }
      })
    return () => {
      cancelled = true
    }
  }, [])

  const enabledKeys = getCachedSchoolFeatures()?.enabledKeys ?? null

  const isLinkEnabled = useCallback(
    (href: string) => {
      void tick
      return mobileLinkEnabled(href, role, enabledKeys, { ready })
    },
    [enabledKeys, ready, role, tick],
  )

  return { ready, enabledKeys, isLinkEnabled }
}