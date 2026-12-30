"use client"

import { useEffect, useState } from "react"

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { SchoolFeaturesModulesCard } from "@/features/schools/school-features-modules-card"
import { api } from "@/lib/api"
import { notifyApiFailure, notifySuccess } from "@/lib/notify"

type FeaturesPayload = {
  enabledKeys: string[]
  revision: number
  updatedAt: string | null
  lastChange: { at: string | null; byName: string | null; byEmail: string | null } | null
}

export function SchoolFeaturesManagement({ schoolId }: { schoolId: string }) {
  const [loading, setLoading] = useState(true)
  const [keys, setKeys] = useState<Set<string>>(new Set())
  const [meta, setMeta] = useState<FeaturesPayload | null>(null)

  async function load() {
    setLoading(true)
    try {
      const payload = await api<FeaturesPayload>(`/schools/${schoolId}/features`)
      setKeys(new Set(payload.enabledKeys))
      setMeta(payload)
    } catch (error) {
      notifyApiFailure(error, "Could not load school features")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void load()
  }, [schoolId])

  async function save(next: Set<string>) {
    try {
      const payload = await api<FeaturesPayload>(`/schools/${schoolId}/features`, {
        method: "PUT",
        body: JSON.stringify({ featureKeys: [...next] }),
      })
      setKeys(new Set(payload.enabledKeys))
      setMeta(payload)
      notifySuccess("Features updated", "School entitlements were saved.")
    } catch (error) {
      notifyApiFailure(error, "Could not save school features")
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>School features & modules</CardTitle>
        <CardDescription>Product modules and services enabled for this school.</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {loading ? (
          <p className="text-muted-foreground text-sm">Loading feature configuration…</p>
        ) : (
          <>
            <SchoolFeaturesModulesCard
              value={keys}
              onChange={(next) => {
                setKeys(next)
                void save(next)
              }}
            />
            {meta?.updatedAt ? (
              <p className="text-muted-foreground text-xs">
                Last updated {new Date(meta.updatedAt).toLocaleString()}
                {meta.lastChange?.byName ? ` by ${meta.lastChange.byName}` : ""}
                {meta.revision ? ` · revision ${meta.revision}` : ""}
              </p>
            ) : null}
          </>
        )}
      </CardContent>
    </Card>
  )
}