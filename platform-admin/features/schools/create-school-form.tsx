"use client"

import { useRef } from "react"
import { useRouter } from "next/navigation"

import { api } from "@/lib/api"
import { notifySuccess } from "@/lib/notify"
import { uploadSchoolBranding } from "@/lib/branding-upload"
import { SchoolForm, emptySchoolForm } from "@/features/schools/school-form"
import {
  SchoolFeaturesModulesCard,
  useCreateSchoolFeatureKeys,
} from "@/features/schools/school-features-modules-card"

export function CreateSchoolForm() {
  const router = useRouter()
  const idempotencyKey = useRef(crypto.randomUUID())
  const { featureKeys, setFeatureKeys } = useCreateSchoolFeatureKeys()

  return (
    <div className="flex flex-col gap-6">
      <SchoolFeaturesModulesCard value={featureKeys} onChange={setFeatureKeys} />
      <SchoolForm
        initial={emptySchoolForm}
        includeCode
        submitLabel="Create school"
        onSubmit={async (body, files) => {
          const result = await api<{ school: { id: string } }>("/schools", {
            method: "POST",
            headers: { "idempotency-key": idempotencyKey.current },
            body: JSON.stringify({ ...body, featureKeys: [...featureKeys] }),
          })
        if (files.logo) {
          await uploadSchoolBranding(result.school.id, "logo", files.logo)
        }
        if (files.banner) {
          await uploadSchoolBranding(result.school.id, "banner", files.banner)
        }
        notifySuccess(
          "School created",
          "A welcome email was queued. The initial password is not included in that email.",
        )
        router.push(`/schools/${result.school.id}`)
        router.refresh()
        }}
      />
    </div>
  )
}
