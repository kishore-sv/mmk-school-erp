"use client"

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react"
import { usePathname } from "next/navigation"

import { api } from "@/lib/api"
import {
  filterHrefByEntitlements,
  type SchoolFeaturesState,
} from "@/lib/feature-entitlements"

type FeaturesResponse = {
  revision: number
  updatedAt: string | null
  enabledKeys: string[]
}

type ContextValue = {
  ready: boolean
  features: SchoolFeaturesState | null
  reload: () => Promise<void>
  isRouteEnabled: (href: string) => boolean
}

const FeatureEntitlementsContext = createContext<ContextValue | null>(null)

export function FeatureEntitlementsProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const [features, setFeatures] = useState<SchoolFeaturesState | null>(null)
  const [ready, setReady] = useState(false)

  const reload = useCallback(async () => {
    try {
      const payload = await api<FeaturesResponse>("/features")
      setFeatures({
        revision: payload.revision,
        updatedAt: payload.updatedAt,
        enabledKeys: new Set(payload.enabledKeys),
      })
    } catch {
      // Keep the last known features; dropping them would re-show disabled links.
    } finally {
      setReady(true)
    }
  }, [])

  useEffect(() => {
    void reload()
  }, [reload, pathname])

  const value = useMemo<ContextValue>(
    () => ({
      ready,
      features,
      reload,
      isRouteEnabled: (href) => filterHrefByEntitlements(features, href, { ready }),
    }),
    [features, ready, reload],
  )

  return <FeatureEntitlementsContext.Provider value={value}>{children}</FeatureEntitlementsContext.Provider>
}

export function useFeatureEntitlements() {
  const context = useContext(FeatureEntitlementsContext)
  if (!context) {
    throw new Error("useFeatureEntitlements must be used within FeatureEntitlementsProvider")
  }
  return context
}