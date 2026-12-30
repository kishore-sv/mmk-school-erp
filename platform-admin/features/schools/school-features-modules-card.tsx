"use client"

import { useMemo, useState } from "react"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { summarizeFeatureSelection } from "@/lib/school-features-summary"
import { defaultFeatureKeySet, SchoolFeatureSelector } from "@/features/schools/school-feature-selector"

type Props = {
  value: Set<string>
  onChange: (keys: Set<string>) => void
}

export function SchoolFeaturesModulesCard({ value, onChange }: Props) {
  const [open, setOpen] = useState(false)
  const summary = useMemo(() => summarizeFeatureSelection(value), [value])

  return (
  <>
    <Card>
      <CardHeader>
        <CardTitle>School features & modules</CardTitle>
        <CardDescription>Choose the product features and services available to this school.</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <ul className="text-muted-foreground list-inside list-disc text-sm">
          <li>{summary.moduleCount} modules enabled</li>
          <li>{summary.optionalCount} optional features enabled</li>
          <li>Public website {summary.publicWebsite ? "enabled" : "disabled"}</li>
          <li>Admissions {summary.admissions ? "enabled" : "disabled"}</li>
        </ul>
        <Button type="button" className="w-fit" onClick={() => setOpen(true)}>
          Configure features
        </Button>
      </CardContent>
    </Card>
    <SchoolFeatureSelector open={open} onOpenChange={setOpen} value={value} onApply={onChange} />
  </>
  )
}

export function useCreateSchoolFeatureKeys() {
  const [featureKeys, setFeatureKeys] = useState<Set<string>>(() => defaultFeatureKeySet())
  return { featureKeys, setFeatureKeys }
}