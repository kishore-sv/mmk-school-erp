"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { api } from "@/lib/api"
import { notifyApiFailure, notifyError, notifySuccess } from "@/lib/notify"
import { uploadSchoolBranding } from "@/lib/branding-upload"

type BrandingPanelProps = {
  schoolId: string
  logoUrl: string | null
  bannerUrl: string | null
}

export function BrandingPanel({ schoolId, logoUrl, bannerUrl }: BrandingPanelProps) {
  const router = useRouter()
  const [pending, setPending] = useState(false)

  async function replace(purpose: "logo" | "banner", file: File | undefined) {
    if (!file) {
      return
    }
    setPending(true)
    try {
      await uploadSchoolBranding(schoolId, purpose, file)
      notifySuccess(purpose === "logo" ? "Logo updated" : "Banner updated")
      router.refresh()
    } catch (error) {
      notifyError("Image not saved", error instanceof Error ? error.message : "The file could not be saved.")
    } finally {
      setPending(false)
    }
  }

  async function remove(purpose: "logo" | "banner") {
    setPending(true)
    try {
      await api(`/schools/${schoolId}/branding/${purpose}`, { method: "DELETE" })
      notifySuccess(purpose === "logo" ? "Logo removed" : "Banner removed")
      router.refresh()
    } catch (error) {
      notifyApiFailure(error, purpose === "logo" ? "Logo was not removed" : "Banner was not removed")
    } finally {
      setPending(false)
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Branding</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-4 md:grid-cols-2">
        <BrandingField
          id="replace-logo"
          label="School logo"
          hint="PNG, JPEG, or WebP. Up to 2 MB."
          preview={logoUrl}
          pending={pending}
          removeLabel="Remove logo"
          onFile={(file) => void replace("logo", file)}
          onRemove={() => void remove("logo")}
          imageClassName="h-24 w-full rounded-md border object-contain"
        />
        <BrandingField
          id="replace-banner"
          label="School banner"
          hint="PNG, JPEG, or WebP. Up to 8 MB."
          preview={bannerUrl}
          pending={pending}
          removeLabel="Remove banner"
          onFile={(file) => void replace("banner", file)}
          onRemove={() => void remove("banner")}
          imageClassName="h-32 w-full rounded-md border object-cover"
        />
      </CardContent>
    </Card>
  )
}

function BrandingField({
  id,
  label,
  hint,
  preview,
  pending,
  removeLabel,
  onFile,
  onRemove,
  imageClassName,
}: {
  id: string
  label: string
  hint: string
  preview: string | null
  pending: boolean
  removeLabel: string
  onFile: (file: File | undefined) => void
  onRemove: () => void
  imageClassName: string
}) {
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id}>{label}</Label>
      <p className="text-muted-foreground text-sm">{hint}</p>
      {preview ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={preview} alt="" className={imageClassName} />
      ) : (
        <p className="text-muted-foreground text-sm">No image uploaded.</p>
      )}
      <Input
        id={id}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        disabled={pending}
        onChange={(event) => onFile(event.target.files?.[0])}
      />
      <Button type="button" variant="outline" disabled={pending} onClick={onRemove}>
        {removeLabel}
      </Button>
    </div>
  )
}