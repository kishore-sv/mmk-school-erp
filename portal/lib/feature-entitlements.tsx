"use client"

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react"
import { usePathname } from "next/navigation"

import { isPortalRouteEnabled } from "@/lib/entitlements"

import { portalApi } from "@/lib/api"

type SchoolFeaturesState = {
  revision: number
  enabledKeys: Set<string>
}

type ContextValue = {
  ready: boolean
  features: SchoolFeaturesState | null
  isRouteEnabled: (role: "teacher" | "student" | "parent", href: string) => boolean
}

const FeatureEntitlementsContext = createContext<ContextValue | null>(null)

export function PortalFeatureEntitlementsProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const [features, setFeatures] = useState<SchoolFeaturesState | null>(null)
  const [ready, setReady] = useState(false)

  const load = useCallback(async () => {
    try {
      const payload = await portalApi<{ revision: number; enabledKeys: string[] }>("/features")
      setFeatures({ revision: payload.revision, enabledKeys: new Set(payload.enabledKeys) })
    } catch {
      // Keep the last known features; dropping them would re-show disabled links.
    } finally {
      setReady(true)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load, pathname])

  const value = useMemo<ContextValue>(
    () => ({
      ready,
      features,
      isRouteEnabled: (role, href) =>
        isPortalRouteEnabled(role, href, features?.enabledKeys ?? null, { ready }),
    }),
    [features, ready],
  )

  return <FeatureEntitlementsContext.Provider value={value}>{children}</FeatureEntitlementsContext.Provider>
}

export function usePortalFeatureEntitlements() {
  const ctx = useContext(FeatureEntitlementsContext)
  if (!ctx) {
    throw new Error("usePortalFeatureEntitlements requires PortalFeatureEntitlementsProvider")
  }
  return ctx
}