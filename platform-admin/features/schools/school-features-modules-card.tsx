"use client"

import { useMemo, useState } from "react"

import { Button } from "@/components/ui/button"
import { summarizeFeatureSelection } from "@/lib/school-features-summary"
import { defaultFeatureKeySet, SchoolFeatureSelector } from "@/features/schools/school-feature-selector"

type Props = {
  value: Set<string>
  onChange: (keys: Set<string>) => void
}

export function SchoolFeaturesModulesCard({ value, onChange }: Props) {
  const [open, setOpen] = useState(false)
  const summary = useMemo(() => summarizeFeatureSelection(value), [value])

  const summaryLine = [
    `${summary.moduleCount} modules enabled`,
    `${summary.optionalCount} optional features`,
    `Public website ${summary.publicWebsite ? "enabled" : "disabled"}`,
    `Admissions ${summary.admissions ? "enabled" : "disabled"}`,
  ].join(" · ")

  return (
    <>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="button" className="shrink-0" onClick={() => setOpen(true)}>
          Configure features
        </Button>
        <p className="text-muted-foreground min-w-0 flex-1 text-sm">{summaryLine}</p>
      </div>
      <SchoolFeatureSelector open={open} onOpenChange={setOpen} value={value} onApply={onChange} />
    </>
  )
}

export function useCreateSchoolFeatureKeys() {
  const [featureKeys, setFeatureKeys] = useState<Set<string>>(() => defaultFeatureKeySet())
  return { featureKeys, setFeatureKeys }
}