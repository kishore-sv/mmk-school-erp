"use client"

import { useCallback, useEffect, useState } from "react"

import { ConfirmDialog } from "@/components/confirm-dialog"
import { Badge } from "@/components/ui/badge"
import { Button, buttonVariants } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select"
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"
import {
  archiveWebsiteMedia,
  fetchWebsiteMedia,
  patchWebsiteMedia,
  type PortalWebsiteMediaItem,
} from "@/lib/admissions/portal-builder-api"
import { uploadPortalWebsiteMedia } from "@/lib/admissions/portal-asset-upload"
import { notifyApiFailure, notifyError, notifySuccess } from "@/lib/notify"
import { cn } from "@/lib/utils"

const CATEGORY_OPTIONS = [
  { value: "gallery", label: "Gallery" },
  { value: "hero", label: "Hero" },
  { value: "campus", label: "Campus" },
  { value: "events", label: "Events" },
  { value: "sports", label: "Sports" },
  { value: "classroom", label: "Classroom" },
]

function categoryLabel(value: string) {
  if (!value.trim()) {
    return "Uncategorized"
  }
  return CATEGORY_OPTIONS.find((opt) => opt.value === value)?.label ?? value
}

function MediaItemCard({
  item,
  onUpdated,
  onRemoved,
}: {
  item: PortalWebsiteMediaItem
  onUpdated: () => void
  onRemoved: () => void
}) {
  const [category, setCategory] = useState(item.category || "gallery")
  const [caption, setCaption] = useState(item.caption)
  const [altText, setAltText] = useState(item.altText)
  const [visible, setVisible] = useState(item.visible)
  const [saving, setSaving] = useState(false)
  const [removing, setRemoving] = useState(false)
  const [removeOpen, setRemoveOpen] = useState(false)

  useEffect(() => {
    setCategory(item.category || "gallery")
    setCaption(item.caption)
    setAltText(item.altText)
    setVisible(item.visible)
  }, [item])

  async function save() {
    setSaving(true)
    try {
      await patchWebsiteMedia(item.id, {
        category: category.trim() || "gallery",
        caption: caption.trim(),
        altText: altText.trim(),
        visible,
      })
      notifySuccess("Media updated")
      onUpdated()
    } catch (error) {
      notifyApiFailure(error, "Could not update media")
    } finally {
      setSaving(false)
    }
  }

  async function confirmRemove() {
    setRemoveOpen(false)
    setRemoving(true)
    try {
      await archiveWebsiteMedia(item.id)
      notifySuccess("Media removed")
      onRemoved()
    } catch (error) {
      notifyApiFailure(error, "Could not remove media")
    } finally {
      setRemoving(false)
    }
  }

  const isImage = item.mediaKind === "image"

  return (
    <div className="overflow-hidden rounded-lg border">
      <div className="bg-muted aspect-[4/3]">
        {item.url && isImage ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={item.url} alt="" className="size-full object-cover" />
        ) : item.url ? (
          <video src={item.url} className="size-full object-cover" controls preload="metadata" />
        ) : (
          <div className="text-muted-foreground flex size-full items-center justify-center text-sm">
            Preview unavailable
          </div>
        )}
      </div>
      <div className="space-y-3 p-3">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="outline">{categoryLabel(item.category)}</Badge>
          {!item.visible ? <Badge variant="secondary">Hidden on site</Badge> : null}
        </div>
        <div className="space-y-2">
          <div className="space-y-1">
            <Label htmlFor={`category-${item.id}`}>Category</Label>
            <NativeSelect
              id={`category-${item.id}`}
              className="w-full"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            >
              {CATEGORY_OPTIONS.map((opt) => (
                <NativeSelectOption key={opt.value} value={opt.value}>
                  {opt.label}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          </div>
          <div className="space-y-1">
            <Label htmlFor={`caption-${item.id}`}>Caption</Label>
            <Textarea
              id={`caption-${item.id}`}
              rows={2}
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              placeholder="Optional caption shown on the gallery"
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor={`alt-${item.id}`}>Alt text</Label>
            <Input
              id={`alt-${item.id}`}
              value={altText}
              onChange={(e) => setAltText(e.target.value)}
              placeholder="Describe the image for accessibility"
            />
          </div>
          <div className="flex items-center justify-between gap-2">
            <Label htmlFor={`visible-${item.id}`}>Show on public site</Label>
            <Switch id={`visible-${item.id}`} checked={visible} onCheckedChange={setVisible} />
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button type="button" size="sm" disabled={saving || removing} onClick={() => void save()}>
            {saving ? "Saving…" : "Save"}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            disabled={saving || removing}
            onClick={() => setRemoveOpen(true)}
          >
            {removing ? "Removing…" : "Remove"}
          </Button>
        </div>
      </div>
      <ConfirmDialog
        open={removeOpen}
        onOpenChange={setRemoveOpen}
        title="Remove media?"
        description="This removes the image from your media library. It will no longer appear on the public site after you publish."
        confirmLabel="Remove"
        pending={removing}
        onConfirm={() => void confirmRemove()}
      />
    </div>
  )
}

export function WebsiteGalleryTab() {
  const [items, setItems] = useState<PortalWebsiteMediaItem[]>([])
  const [loading, setLoading] = useState(true)
  const [uploading, setUploading] = useState(false)
  const [uploadCategory, setUploadCategory] = useState("gallery")
  const [uploadCaption, setUploadCaption] = useState("")
  const [uploadAltText, setUploadAltText] = useState("")

  const refresh = useCallback(async () => {
    setLoading(true)
    try {
      const res = await fetchWebsiteMedia()
      setItems(res.media)
    } catch (error) {
      notifyApiFailure(error, "Could not load media")
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void refresh()
  }, [refresh])

  async function onFilesSelected(event: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? [])
    event.target.value = ""
    if (files.length === 0) {
      return
    }

    setUploading(true)
    let uploaded = 0
    try {
      for (const file of files) {
        await uploadPortalWebsiteMedia(file, {
          category: uploadCategory.trim() || "gallery",
          caption: uploadCaption,
          altText: uploadAltText,
          mediaKind: file.type.startsWith("video/") ? "video" : "image",
        })
        uploaded += 1
      }
      notifySuccess(uploaded === 1 ? "Image uploaded" : `${uploaded} files uploaded`)
      setUploadCaption("")
      setUploadAltText("")
      await refresh()
    } catch (error) {
      if (error instanceof Error && !("status" in error)) {
        notifyError("Upload failed", error.message)
      } else {
        notifyApiFailure(error, "Upload failed")
      }
    } finally {
      setUploading(false)
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Gallery & media</CardTitle>
        <CardDescription>
          Upload images for the public gallery and other site sections. PNG, JPEG, or WebP up to 8 MB (MP4 or WebM
          videos up to 50 MB). Recommended gallery size: 1200 × 1200 px or larger.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="space-y-3 rounded-lg border p-4">
          <p className="text-sm font-medium">Upload</p>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label htmlFor="upload-category">Category</Label>
              <NativeSelect
                id="upload-category"
                className="w-full"
                value={uploadCategory}
                disabled={uploading}
                onChange={(e) => setUploadCategory(e.target.value)}
              >
                {CATEGORY_OPTIONS.map((opt) => (
                  <NativeSelectOption key={opt.value} value={opt.value}>
                    {opt.label}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
            </div>
            <div className="space-y-1 sm:col-span-2">
              <Label htmlFor="upload-caption">Caption (optional)</Label>
              <Input
                id="upload-caption"
                value={uploadCaption}
                disabled={uploading}
                onChange={(e) => setUploadCaption(e.target.value)}
                placeholder="Shown under the image on the gallery page"
              />
            </div>
            <div className="space-y-1 sm:col-span-2">
              <Label htmlFor="upload-alt">Alt text (optional)</Label>
              <Input
                id="upload-alt"
                value={uploadAltText}
                disabled={uploading}
                onChange={(e) => setUploadAltText(e.target.value)}
                placeholder="Short description for screen readers"
              />
            </div>
          </div>
          <label
            className={cn(
              buttonVariants({ variant: "outline" }),
              uploading && "pointer-events-none opacity-50",
            )}
          >
            {uploading ? "Uploading…" : "Upload images"}
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp,video/mp4,video/webm"
              multiple
              className="sr-only"
              disabled={uploading}
              onChange={(e) => void onFilesSelected(e)}
            />
          </label>
        </div>

        <div>
          <p className="text-muted-foreground mb-3 text-sm">
            {loading ? "Loading media…" : `${items.length} media item(s)`}
          </p>
          {items.length === 0 && !loading ? (
            <p className="text-muted-foreground rounded-lg border border-dashed px-3 py-10 text-center text-sm">
              No media yet. Upload photos to build your gallery.
            </p>
          ) : null}
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {items.map((item) => (
              <MediaItemCard key={item.id} item={item} onUpdated={() => void refresh()} onRemoved={() => void refresh()} />
            ))}
          </div>
        </div>
      </CardContent>
    </Card>
  )
}