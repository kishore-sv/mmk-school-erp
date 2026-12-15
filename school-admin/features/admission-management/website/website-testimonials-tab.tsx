"use client"

import { useCallback, useEffect, useState } from "react"

import { ConfirmDialog } from "@/components/confirm-dialog"
import { Badge } from "@/components/ui/badge"
import { Button, buttonVariants } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"
import { usePortalBuilder } from "@/features/admission-management/portal-builder/portal-builder-context"
import {
  archiveWebsiteTestimonial,
  createWebsiteTestimonial,
  fetchWebsiteTestimonials,
  patchWebsiteTestimonial,
  type PortalWebsiteTestimonialItem,
} from "@/lib/admissions/portal-builder-api"
import { uploadPortalWebsiteImage } from "@/lib/admissions/portal-asset-upload"
import { notifyApiFailure, notifyError, notifySuccess } from "@/lib/notify"
import { cn } from "@/lib/utils"

function TestimonialEditorCard({
  item,
  onUpdated,
  onRemoved,
  onMove,
  canMoveUp,
  canMoveDown,
}: {
  item: PortalWebsiteTestimonialItem
  onUpdated: () => void
  onRemoved: () => void
  onMove: (direction: "up" | "down") => void
  canMoveUp: boolean
  canMoveDown: boolean
}) {
  const [displayName, setDisplayName] = useState(item.displayName)
  const [relationship, setRelationship] = useState(item.relationship)
  const [body, setBody] = useState(item.body)
  const [visible, setVisible] = useState(item.visible)
  const [imageUrl, setImageUrl] = useState(item.imageUrl)
  const [imageStorageKey, setImageStorageKey] = useState(item.imageStorageKey ?? "")
  const [saving, setSaving] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [removing, setRemoving] = useState(false)
  const [removeOpen, setRemoveOpen] = useState(false)

  useEffect(() => {
    setDisplayName(item.displayName)
    setRelationship(item.relationship)
    setBody(item.body)
    setVisible(item.visible)
    setImageUrl(item.imageUrl)
    setImageStorageKey(item.imageStorageKey ?? "")
  }, [item])

  async function save() {
    if (!displayName.trim() || !body.trim()) {
      notifyError("Missing fields", "Name and quote are required.")
      return
    }
    setSaving(true)
    try {
      await patchWebsiteTestimonial(item.id, {
        displayName: displayName.trim(),
        relationship: relationship.trim(),
        body: body.trim(),
        visible,
        imageStorageKey: imageStorageKey.trim(),
      })
      notifySuccess("Testimonial updated")
      onUpdated()
    } catch (error) {
      notifyApiFailure(error, "Could not update testimonial")
    } finally {
      setSaving(false)
    }
  }

  async function onPhotoSelected(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ""
    if (!file) {
      return
    }
    setUploading(true)
    const localPreview = URL.createObjectURL(file)
    setImageUrl(localPreview)
    try {
      const uploaded = await uploadPortalWebsiteImage(file, { category: "testimonial" })
      setImageStorageKey(uploaded.objectKey)
      notifySuccess("Photo uploaded - save to apply")
    } catch (error) {
      URL.revokeObjectURL(localPreview)
      setImageUrl(item.imageUrl)
      if (error instanceof Error && !("status" in error)) {
        notifyError("Upload failed", error.message)
      } else {
        notifyApiFailure(error, "Upload failed")
      }
    } finally {
      setUploading(false)
    }
  }

  function clearPhoto() {
    setImageStorageKey("")
    setImageUrl(null)
  }

  async function confirmRemove() {
    setRemoveOpen(false)
    setRemoving(true)
    try {
      await archiveWebsiteTestimonial(item.id)
      notifySuccess("Testimonial removed")
      onRemoved()
    } catch (error) {
      notifyApiFailure(error, "Could not remove testimonial")
    } finally {
      setRemoving(false)
    }
  }

  return (
    <div className="space-y-3 rounded-lg border p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          {!visible ? <Badge variant="secondary">Hidden on site</Badge> : <Badge variant="outline">Visible</Badge>}
          <span className="text-muted-foreground text-xs">Order {item.sortOrder + 1}</span>
        </div>
        <div className="flex flex-wrap gap-1">
          <Button type="button" variant="outline" size="sm" disabled={!canMoveUp} onClick={() => onMove("up")}>
            Move up
          </Button>
          <Button type="button" variant="outline" size="sm" disabled={!canMoveDown} onClick={() => onMove("down")}>
            Move down
          </Button>
        </div>
      </div>
      <div className="flex flex-col gap-4 sm:flex-row">
        <div className="shrink-0 space-y-2">
          <p className="text-sm font-medium">Photo (optional)</p>
          <div className="bg-muted size-24 overflow-hidden rounded-full border">
            {imageUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={imageUrl} alt="" className="size-full object-cover" />
            ) : (
              <div className="text-muted-foreground flex size-full items-center justify-center text-xs">No photo</div>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            <label
              className={cn(
                buttonVariants({ variant: "outline", size: "sm" }),
                (uploading || saving) && "pointer-events-none opacity-50",
              )}
            >
              {uploading ? "Uploading…" : "Upload"}
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="sr-only"
                disabled={uploading || saving}
                onChange={(e) => void onPhotoSelected(e)}
              />
            </label>
            {imageUrl ? (
              <Button type="button" variant="ghost" size="sm" onClick={clearPhoto}>
                Remove photo
              </Button>
            ) : null}
          </div>
        </div>
        <div className="min-w-0 flex-1 space-y-3">
          <div className="space-y-1">
            <Label htmlFor={`name-${item.id}`}>Name</Label>
            <Input id={`name-${item.id}`} value={displayName} onChange={(e) => setDisplayName(e.target.value)} />
          </div>
          <div className="space-y-1">
            <Label htmlFor={`rel-${item.id}`}>Relationship (e.g. Parent of Class 5)</Label>
            <Input id={`rel-${item.id}`} value={relationship} onChange={(e) => setRelationship(e.target.value)} />
          </div>
          <div className="space-y-1">
            <Label htmlFor={`body-${item.id}`}>Quote</Label>
            <Textarea
              id={`body-${item.id}`}
              value={body}
              rows={4}
              onChange={(e) => setBody(e.target.value)}
              placeholder="What they said about the school"
            />
          </div>
          <div className="flex items-center justify-between gap-3 rounded-md border px-3 py-2">
            <Label htmlFor={`vis-${item.id}`}>Show on public site</Label>
            <Switch id={`vis-${item.id}`} checked={visible} onCheckedChange={setVisible} />
          </div>
        </div>
      </div>
      <div className="flex flex-wrap justify-end gap-2">
        <Button type="button" variant="outline" disabled={removing} onClick={() => setRemoveOpen(true)}>
          Remove
        </Button>
        <Button type="button" disabled={saving || uploading} onClick={() => void save()}>
          {saving ? "Saving…" : "Save"}
        </Button>
      </div>
      <ConfirmDialog
        open={removeOpen}
        onOpenChange={setRemoveOpen}
        title="Remove testimonial?"
        description="This removes the quote from your library. It will disappear from the public site after you publish."
        confirmLabel="Remove"
        pending={removing}
        onConfirm={() => void confirmRemove()}
      />
    </div>
  )
}

function HomepageTestimonialsSettings() {
  const { state, patchDraft } = usePortalBuilder()
  if (!state) {
    return null
  }
  const draft = (state.draft.website ?? {}) as Record<string, unknown>
  const home = (draft.home ?? {}) as Record<string, unknown>
  const testimonials = (home.testimonials ?? { enabled: false, title: "Parent voices" }) as {
    enabled: boolean
    title: string
  }

  async function update(patch: Partial<{ enabled: boolean; title: string }>) {
    await patchDraft(
      {
        website: {
          ...draft,
          home: {
            ...home,
            testimonials: { ...testimonials, ...patch },
          },
        },
      },
      { silent: true },
    )
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Homepage section</CardTitle>
        <CardDescription>
          Shows up to four testimonials on the home page (by sort order below). Use Save and publish to update the
          live site.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="flex items-center justify-between gap-3 rounded-md border px-3 py-2">
          <Label>Show testimonials on home</Label>
          <Switch checked={testimonials.enabled} onCheckedChange={(checked) => void update({ enabled: checked })} />
        </div>
        <div className="space-y-1">
          <Label>Section title</Label>
          <Input
            value={testimonials.title ?? ""}
            onChange={(e) => void update({ title: e.target.value })}
            placeholder="Parent voices"
          />
        </div>
      </CardContent>
    </Card>
  )
}

export function WebsiteTestimonialsTab() {
  const [items, setItems] = useState<PortalWebsiteTestimonialItem[]>([])
  const [loading, setLoading] = useState(true)
  const [creating, setCreating] = useState(false)
  const [newName, setNewName] = useState("")
  const [newRelationship, setNewRelationship] = useState("")
  const [newBody, setNewBody] = useState("")

  const refresh = useCallback(async () => {
    setLoading(true)
    try {
      const res = await fetchWebsiteTestimonials()
      setItems(res.testimonials)
    } catch (error) {
      notifyApiFailure(error, "Could not load testimonials")
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void refresh()
  }, [refresh])

  async function addTestimonial() {
    if (!newName.trim() || !newBody.trim()) {
      notifyError("Missing fields", "Name and quote are required.")
      return
    }
    setCreating(true)
    try {
      await createWebsiteTestimonial({
        displayName: newName.trim(),
        relationship: newRelationship.trim(),
        body: newBody.trim(),
        visible: true,
      })
      notifySuccess("Testimonial added")
      setNewName("")
      setNewRelationship("")
      setNewBody("")
      await refresh()
    } catch (error) {
      notifyApiFailure(error, "Could not add testimonial")
    } finally {
      setCreating(false)
    }
  }

  async function moveItem(id: string, direction: "up" | "down") {
    const sorted = [...items].sort((a, b) => a.sortOrder - b.sortOrder)
    const index = sorted.findIndex((row) => row.id === id)
    if (index < 0) {
      return
    }
    const swapIndex = direction === "up" ? index - 1 : index + 1
    if (swapIndex < 0 || swapIndex >= sorted.length) {
      return
    }
    const current = sorted[index]!
    const other = sorted[swapIndex]!
    try {
      await Promise.all([
        patchWebsiteTestimonial(current.id, { sortOrder: other.sortOrder }),
        patchWebsiteTestimonial(other.id, { sortOrder: current.sortOrder }),
      ])
      await refresh()
    } catch (error) {
      notifyApiFailure(error, "Could not reorder")
    }
  }

  const sorted = [...items].sort((a, b) => a.sortOrder - b.sortOrder)

  return (
    <div className="space-y-4">
      <HomepageTestimonialsSettings />
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Parent & alumni quotes</CardTitle>
          <CardDescription>
            Add short testimonials with an optional portrait. Changes go live after you publish the website.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="space-y-3 rounded-lg border p-4">
            <p className="text-sm font-medium">Add testimonial</p>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label htmlFor="new-name">Name</Label>
                <Input
                  id="new-name"
                  value={newName}
                  disabled={creating}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Parent name"
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="new-rel">Relationship</Label>
                <Input
                  id="new-rel"
                  value={newRelationship}
                  disabled={creating}
                  onChange={(e) => setNewRelationship(e.target.value)}
                  placeholder="Parent of Class 8"
                />
              </div>
              <div className="space-y-1 sm:col-span-2">
                <Label htmlFor="new-body">Quote</Label>
                <Textarea
                  id="new-body"
                  value={newBody}
                  disabled={creating}
                  rows={3}
                  onChange={(e) => setNewBody(e.target.value)}
                />
              </div>
            </div>
            <Button type="button" disabled={creating} onClick={() => void addTestimonial()}>
              {creating ? "Adding…" : "Add testimonial"}
            </Button>
          </div>

          <div>
            <p className="text-muted-foreground mb-3 text-sm">
              {loading ? "Loading…" : `${sorted.length} testimonial(s)`}
            </p>
            {sorted.length === 0 && !loading ? (
              <p className="text-muted-foreground rounded-lg border border-dashed px-3 py-10 text-center text-sm">
                No testimonials yet. Add a quote above, then publish your website.
              </p>
            ) : null}
            <div className="space-y-4">
              {sorted.map((item, index) => (
                <TestimonialEditorCard
                  key={item.id}
                  item={item}
                  canMoveUp={index > 0}
                  canMoveDown={index < sorted.length - 1}
                  onMove={(direction) => void moveItem(item.id, direction)}
                  onUpdated={() => void refresh()}
                  onRemoved={() => void refresh()}
                />
              ))}
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}