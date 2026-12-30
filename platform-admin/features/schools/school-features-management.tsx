"use client"

import { useEffect, useMemo, useState } from "react"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { api } from "@/lib/api"
import { notifyApiFailure, notifySuccess } from "@/lib/notify"
import { summarizeFeatureSelection } from "@/lib/school-features-summary"
import { SchoolFeatureSelector } from "@/features/schools/school-feature-selector"

type FeaturesPayload = {
  enabledKeys: string[]
  revision: number
  updatedAt: string | null
  lastChange: { at: string | null; byName: string | null; byEmail: string | null } | null
}

export function SchoolFeaturesManagement({ schoolId }: { schoolId: string }) {
  const [open, setOpen] = useState(false)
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

  const summary = useMemo(() => summarizeFeatureSelection(keys), [keys])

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
    <>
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
              <ul className="text-muted-foreground list-inside list-disc text-sm">
                <li>{summary.moduleCount} modules enabled</li>
                <li>{summary.optionalCount} optional features enabled</li>
                <li>Public website {summary.publicWebsite ? "enabled" : "disabled"}</li>
                <li>Admissions {summary.admissions ? "enabled" : "disabled"}</li>
              </ul>
              {meta?.updatedAt ? (
                <p className="text-muted-foreground text-xs">
                  Last updated {new Date(meta.updatedAt).toLocaleString()}
                  {meta.lastChange?.byName ? ` by ${meta.lastChange.byName}` : ""}
                  {meta.revision ? ` · revision ${meta.revision}` : ""}
                </p>
              ) : null}
              <Button type="button" className="w-fit" onClick={() => setOpen(true)}>
                Manage features
              </Button>
            </>
          )}
        </CardContent>
      </Card>
      <SchoolFeatureSelector
        open={open}
        onOpenChange={setOpen}
        value={keys}
        onApply={(next) => {
          setKeys(next)
          void save(next)
        }}
      />
    </>
  )
}