"use client"

import { useRouter } from "next/navigation"
import { useMemo, useState } from "react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { schoolApi } from "@/lib/api"
import type { PortalContextResponse } from "@/lib/admission-types"

export function ApplicationForm({ context }: { context: PortalContextResponse }) {
  const router = useRouter()
  const [gradeId, setGradeId] = useState(context.eligibleClasses[0]?.id ?? "")
  const [values, setValues] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)

  const fields = useMemo(() => context.formConfig.fields, [context.formConfig.fields])

  async function saveDraft() {
    if (!context.academicYear?.id || !gradeId) {
      toast.error("Select a class and ensure an admission year is active.")
      return
    }
    setSaving(true)
    try {
      const body = {
        academicYearId: context.academicYear.id,
        gradeId,
        applicantFirstName: values.applicantFirstName ?? "",
        applicantLastName: values.applicantLastName ?? "",
        dateOfBirth: values.dateOfBirth ?? "",
        gender: values.gender,
        addressLine1: values.addressLine1,
        parentFirstName: values.parentFirstName,
        parentLastName: values.parentLastName,
        parentEmail: values.parentEmail,
        parentPhone: values.parentPhone,
        previousSchool: values.previousSchool,
        formData: {},
      }
      const created = await schoolApi<{ id: string }>("/admissions/applicant/applications", {
        method: "POST",
        body: JSON.stringify(body),
      })
      toast.success("Draft saved.")
      router.replace(`/portal/applications/${created.id}`)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not save draft.")
    } finally {
      setSaving(false)
    }
  }

  if (!context.admissionsOpen) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Admissions are closed</CardTitle>
        </CardHeader>
        <CardContent className="text-muted-foreground text-sm">
          New applications cannot be started right now. You can still sign in to view existing applications.
        </CardContent>
      </Card>
    )
  }

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold tracking-tight">Start application</h1>
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Class and student details</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="grade">Applied class</Label>
            <select
              id="grade"
              className="border-input h-9 w-full rounded-lg border bg-transparent px-2 text-sm"
              value={gradeId}
              onChange={(event) => setGradeId(event.target.value)}
            >
              {context.eligibleClasses.map((grade) => (
                <option key={grade.id} value={grade.id}>
                  {grade.name}
                </option>
              ))}
            </select>
          </div>
          {fields.map((field) => (
            <div className="space-y-2" key={field.key}>
              <Label htmlFor={field.key}>
                {field.label}
                {field.required ? " *" : ""}
              </Label>
              <Input
                id={field.key}
                type={field.type === "date" ? "date" : field.type === "email" ? "email" : "text"}
                required={field.required}
                value={values[field.key] ?? ""}
                onChange={(event) => setValues((prev) => ({ ...prev, [field.key]: event.target.value }))}
              />
            </div>
          ))}
          <Button type="button" disabled={saving} onClick={saveDraft}>
            Save draft
          </Button>
        </CardContent>
      </Card>
    </div>
  )
}