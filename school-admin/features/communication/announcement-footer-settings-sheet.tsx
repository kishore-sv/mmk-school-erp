"use client"

import { useCallback, useEffect, useState } from "react"
import { IconSettings } from "@tabler/icons-react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { Textarea } from "@/components/ui/textarea"
import {
  getAnnouncementFooterSettings,
  updateAnnouncementFooterSettings,
} from "@/lib/announcements/api"
import { uploadAnnouncementFooterImage } from "@/lib/announcements/upload-footer-image"
import { notifyApiFailure, notifyError, notifySuccess } from "@/lib/notify"

export function AnnouncementFooterSettingsButton() {
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const [pending, setPending] = useState(false)
  const [enabled, setEnabled] = useState(false)
  const [bodyText, setBodyText] = useState("")
  const [imageUrl, setImageUrl] = useState<string | null>(null)
  const [imageUploadId, setImageUploadId] = useState<string | null>(null)
  const [pendingFile, setPendingFile] = useState<File | null>(null)
  const [clearImage, setClearImage] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const { settings } = await getAnnouncementFooterSettings()
      setEnabled(settings.enabled)
      setBodyText(settings.bodyText ?? "")
      setImageUrl(settings.imageUrl)
      setImageUploadId(settings.imageStorageUploadId)
      setPendingFile(null)
      setClearImage(false)
    } catch (e) {
      notifyApiFailure(e, "Footer settings could not be loaded")
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (open) {
      void load()
    }
  }, [load, open])

  const onPickImage = (file: File | undefined) => {
    if (!file) {
      return
    }
    setPendingFile(file)
    setClearImage(false)
    setImageUrl(URL.createObjectURL(file))
  }

  const onRemoveImage = () => {
    setPendingFile(null)
    setImageUrl(null)
    setImageUploadId(null)
    setClearImage(true)
  }

  const save = async () => {
    setPending(true)
    try {
      let nextUploadId = imageUploadId
      if (pendingFile) {
        nextUploadId = await uploadAnnouncementFooterImage(pendingFile)
      }
      const { settings } = await updateAnnouncementFooterSettings({
        enabled,
        bodyText: bodyText.trim() ? bodyText.trim() : null,
        ...(clearImage ? { clearImage: true, imageStorageUploadId: null } : {}),
        ...(!clearImage && (pendingFile || nextUploadId) ? { imageStorageUploadId: nextUploadId } : {}),
      })
      setImageUrl(settings.imageUrl)
      setImageUploadId(settings.imageStorageUploadId)
      setPendingFile(null)
      setClearImage(false)
      notifySuccess("Announcement footer saved")
      setOpen(false)
    } catch (e) {
      notifyError("Save failed", e instanceof Error ? e.message : "Try again.")
    } finally {
      setPending(false)
    }
  }

  return (
    <>
      <Button type="button" variant="outline" onClick={() => setOpen(true)}>
        <IconSettings />
        Settings
      </Button>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="right" className="flex w-full flex-col gap-0 overflow-hidden p-0 sm:max-w-lg">
          <SheetHeader className="shrink-0 border-b px-6 py-5">
            <SheetTitle>Announcement footer</SheetTitle>
            <SheetDescription>
              Optional sign-off shown at the bottom of every school announcement. Turn it off anytime.
            </SheetDescription>
          </SheetHeader>
          <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-6 py-5">
            {loading ? <p className="text-muted-foreground text-sm">Loading…</p> : null}
            {!loading ? (
              <>
                <label className="flex cursor-pointer items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={enabled}
                    onChange={(e) => setEnabled(e.target.checked)}
                  />
                  Show footer on published announcements
                </label>
                <div className="grid gap-2">
                  <Label htmlFor="school-footer-text">Footer text</Label>
                  <Textarea
                    id="school-footer-text"
                    rows={8}
                    value={bodyText}
                    placeholder={"Thanks & Regards,\nOffice of the Registrar"}
                    onChange={(e) => setBodyText(e.target.value)}
                  />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="school-footer-image">Footer image (optional)</Label>
                  {imageUrl ? (
                    <div className="flex items-center gap-3 rounded-lg border p-3">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={imageUrl} alt="" className="max-h-16 w-auto object-contain" />
                      <Button type="button" variant="ghost" size="sm" onClick={onRemoveImage}>
                        Remove
                      </Button>
                    </div>
                  ) : null}
                  <Input
                    id="school-footer-image"
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    disabled={pending}
                    onChange={(e) => onPickImage(e.target.files?.[0])}
                  />
                  <p className="text-muted-foreground text-xs">PNG, JPEG, or WebP up to 2 MB.</p>
                </div>
              </>
            ) : null}
          </div>
          <SheetFooter className="shrink-0 border-t px-6 py-5 sm:flex-row sm:justify-end sm:gap-2">
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="button" disabled={pending || loading} onClick={() => void save()}>
              Save footer
            </Button>
          </SheetFooter>
        </SheetContent>
      </Sheet>
    </>
  )
}