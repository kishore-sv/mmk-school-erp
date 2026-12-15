"use client"

import Link from "next/link"
import { useEffect, useState } from "react"
import { toast } from "sonner"

import { Badge } from "@/components/ui/badge"
import { Button, buttonVariants } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"
import { PortalBuilderSeoTab, PortalBuilderSettingsTab } from "@/features/admission-management/portal-builder/portal-builder-tabs"
import { usePortalBuilder } from "@/features/admission-management/portal-builder/portal-builder-context"
import {
  createWebsiteFacility,
  fetchWebsiteAnnouncements,
  fetchWebsiteFacilities,
  fetchWebsitePreview,
} from "@/lib/admissions/portal-builder-api"
import { uploadPortalWebsiteImage } from "@/lib/admissions/portal-asset-upload"
import { formatDisplayDate } from "@/lib/format-display-date"
import { notifyApiFailure, notifyError, notifySuccess } from "@/lib/notify"
import { cn } from "@/lib/utils"

import { WebsiteThemeColorsEditor } from "./website-theme-colors"
import type { WebsiteThemePreset } from "./website-theme-presets"

type StandardWebsite = Record<string, any>

function websiteDraft(state: { draft: { website: Record<string, unknown> } } | null): StandardWebsite {
  return (state?.draft.website ?? {}) as StandardWebsite
}

export function WebsiteOverviewTab() {
  const { state } = usePortalBuilder()
  if (!state) {
    return null
  }
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Live site</CardTitle>
        <CardDescription>Use Save and publish at the top of this page to push your edits to the public website.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3 text-sm">
        <p>
          <span className="text-muted-foreground">Public URL:</span>{" "}
          <Link className="underline-offset-4 hover:underline" href={state.urls.publicUrl} target="_blank">
            {state.urls.publicUrl}
          </Link>
        </p>
        <p>
          <span className="text-muted-foreground">Last updated:</span>{" "}
          {formatDisplayDate(state.publication.publishedAt?.slice(0, 10) ?? null)}
        </p>
      </CardContent>
    </Card>
  )
}

export function WebsiteBrandingTab() {
  const { state, patchDraft } = usePortalBuilder()
  if (!state) {
    return null
  }
  const draft = websiteDraft(state)
  const branding = draft.branding ?? {}
  const theme = draft.theme ?? {}

  async function update(field: string, value: unknown, section: "branding" | "theme") {
    await patchDraft(
      {
        website: {
          ...draft,
          [section]: { ...(section === "branding" ? branding : theme), [field]: value },
        },
      },
      { silent: true },
    )
  }

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Branding</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <Field label="Tagline" value={branding.tagline ?? ""} onChange={(v) => void update("tagline", v, "branding")} />
          <Toggle label="Show logo in header" checked={branding.showLogoInHeader !== false} onCheckedChange={(v) => void update("showLogoInHeader", v, "branding")} />
          <Toggle label="Show logo in footer" checked={branding.showLogoInFooter !== false} onCheckedChange={(v) => void update("showLogoInFooter", v, "branding")} />
          <p className="text-muted-foreground text-xs">Upload the school logo from School Setup → Profile.</p>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Theme colours</CardTitle>
          <CardDescription>Sets the public site header bar, buttons, and accents on the admission portal.</CardDescription>
        </CardHeader>
        <CardContent>
          <WebsiteThemeColorsEditor
            theme={theme}
            onApplyPreset={(preset: WebsiteThemePreset) =>
              void patchDraft(
                {
                  website: {
                    ...draft,
                    theme: { ...theme, ...preset.theme },
                  },
                },
                { silent: true },
              )
            }
            onChangeField={(key, value) => void update(key, value, "theme")}
          />
        </CardContent>
      </Card>
    </div>
  )
}

const BANNER_ALIGNMENTS = ["left", "center", "right"] as const

export function WebsiteBannerTab() {
  const { state, patchDraft } = usePortalBuilder()
  if (!state) {
    return null
  }
  const draft = websiteDraft(state)
  const banner = {
    enabled: false,
    text: "",
    textAlign: "center" as (typeof BANNER_ALIGNMENTS)[number],
    ...(draft.banner ?? {}),
  }

  async function updateBanner(patch: Partial<typeof banner>) {
    await patchDraft(
      {
        website: {
          ...draft,
          banner: { ...banner, ...patch },
        },
      },
      { silent: true },
    )
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Site banner</CardTitle>
        <CardDescription>
          A coloured strip above the main navigation on every page. Save and publish to show or hide it on the live site.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <Toggle
          label="Show banner on website"
          checked={banner.enabled}
          onCheckedChange={(enabled) => void updateBanner({ enabled })}
        />
        <div className="space-y-2">
          <Label htmlFor="site-banner-text">Banner text</Label>
          <Textarea
            id="site-banner-text"
            rows={3}
            placeholder="e.g. Admissions open for 2026–27 - Apply today"
            value={banner.text}
            onChange={(e) => void updateBanner({ text: e.target.value })}
          />
        </div>
        <div className="space-y-2">
          <Label>Text alignment</Label>
          <div className="flex flex-wrap gap-2">
            {BANNER_ALIGNMENTS.map((align) => (
              <Button
                key={align}
                type="button"
                size="sm"
                variant={banner.textAlign === align ? "default" : "outline"}
                className="capitalize"
                onClick={() => void updateBanner({ textAlign: align })}
              >
                {align}
              </Button>
            ))}
          </div>
        </div>
        <div className="rounded-md border bg-primary text-primary-foreground">
          <p
            className={cn(
              "px-4 py-2 text-sm font-medium",
              banner.textAlign === "left" && "text-left",
              banner.textAlign === "center" && "text-center",
              banner.textAlign === "right" && "text-right",
            )}
          >
            {banner.enabled && banner.text.trim()
              ? banner.text.trim()
              : "Preview - enable the banner and add text above"}
          </p>
        </div>
      </CardContent>
    </Card>
  )
}

export function WebsiteHomepageTab() {
  const { state, patchDraft } = usePortalBuilder()
  if (!state) {
    return null
  }
  const draft = websiteDraft(state)
  const hero = draft.home?.hero ?? {}

  async function updateHero(patch: Record<string, unknown>) {
    await patchDraft(
      {
        website: {
          ...draft,
          home: { ...draft.home, hero: { ...hero, ...patch } },
        },
      },
      { silent: true },
    )
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Homepage hero</CardTitle>
        <CardDescription>
          Wide campus or building photo for the full-width hero background (PNG, JPEG, or WebP, up to 8 MB). Recommended
          size: 1920 × 800 px or larger (~21:9 widescreen).
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <HeroImageField
          storageKey={typeof hero.imageStorageKey === "string" ? hero.imageStorageKey : ""}
          onUploaded={(objectKey) => void updateHero({ imageStorageKey: objectKey })}
          onRemove={() => void updateHero({ imageStorageKey: "" })}
        />
        <Field label="Headline" value={hero.headline ?? ""} onChange={(v) => void updateHero({ headline: v })} />
        <TextField label="Description" value={hero.description ?? ""} onChange={(v) => void updateHero({ description: v })} />
        <Field label="Primary CTA label" value={hero.primaryCtaLabel ?? ""} onChange={(v) => void updateHero({ primaryCtaLabel: v })} />
        <Field
          label="Secondary CTA label"
          value={hero.secondaryCtaLabel ?? ""}
          onChange={(v) => void updateHero({ secondaryCtaLabel: v })}
        />
        <Field
          label="Secondary CTA link"
          value={hero.secondaryCtaHref ?? ""}
          onChange={(v) => void updateHero({ secondaryCtaHref: v })}
        />
      </CardContent>
    </Card>
  )
}

function HeroImageField({
  storageKey,
  onUploaded,
  onRemove,
}: {
  storageKey: string
  onUploaded: (objectKey: string) => void
  onRemove: () => void
}) {
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [uploading, setUploading] = useState(false)

  useEffect(() => {
    let cancelled = false
    setPreviewUrl(null)
    if (!storageKey.trim()) {
      return
    }
    void fetchWebsitePreview()
      .then((data) => {
        if (cancelled) {
          return
        }
        const url = (data.website as { home?: { hero?: { imageUrl?: string | null } } })?.home?.hero?.imageUrl
        if (url) {
          setPreviewUrl(url)
        }
      })
      .catch(() => {
        /* preview optional for thumbnail */
      })
    return () => {
      cancelled = true
    }
  }, [storageKey])

  async function onFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ""
    if (!file) {
      return
    }
    setUploading(true)
    const localPreview = URL.createObjectURL(file)
    setPreviewUrl(localPreview)
    try {
      const result = await uploadPortalWebsiteImage(file, { category: "hero" })
      const refreshed = await fetchWebsitePreview()
      const resolved =
        (refreshed.website as { home?: { hero?: { imageUrl?: string | null } } })?.home?.hero?.imageUrl ?? localPreview
      setPreviewUrl(resolved)
      onUploaded(result.objectKey)
      notifySuccess("Hero image uploaded")
    } catch (error) {
      URL.revokeObjectURL(localPreview)
      setPreviewUrl(null)
      if (storageKey.trim()) {
        void fetchWebsitePreview().then((data) => {
          const url = (data.website as { home?: { hero?: { imageUrl?: string | null } } })?.home?.hero?.imageUrl
          if (url) {
            setPreviewUrl(url)
          }
        })
      }
      if (error instanceof Error && !("status" in error)) {
        notifyError("Hero image not uploaded", error.message)
      } else {
        notifyApiFailure(error, "Hero image not uploaded")
      }
    } finally {
      setUploading(false)
    }
  }

  return (
    <div className="space-y-2">
      <Label>Hero background image</Label>
      {previewUrl ? (
        <div className="overflow-hidden rounded-lg border">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={previewUrl} alt="" className="aspect-[21/9] max-h-52 w-full object-cover" />
        </div>
      ) : (
        <p className="text-muted-foreground rounded-lg border border-dashed px-3 py-8 text-center text-sm">
          No hero image yet. Upload a wide photo for the homepage banner.
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <label
          className={cn(
            buttonVariants({ variant: "outline" }),
            uploading && "pointer-events-none opacity-50",
          )}
        >
          {uploading ? "Uploading…" : storageKey ? "Replace image" : "Upload image"}
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="sr-only"
            disabled={uploading}
            onChange={(e) => void onFileChange(e)}
          />
        </label>
        {storageKey ? (
          <Button
            type="button"
            variant="ghost"
            disabled={uploading}
            onClick={() => {
              setPreviewUrl(null)
              onRemove()
            }}
          >
            Remove
          </Button>
        ) : null}
      </div>
      {storageKey ? <p className="text-muted-foreground text-xs">Save and publish to show this image on the live public site.</p> : null}
    </div>
  )
}

export function WebsiteNavigationTab() {
  const { state, patchDraft } = usePortalBuilder()
  if (!state) {
    return null
  }
  const draft = websiteDraft(state)
  const navigation = (draft.navigation ?? []) as Array<{ pageId: string; label: string; enabled: boolean }>

  async function toggle(pageId: string, enabled: boolean) {
    if (pageId === "home" || pageId === "contact") {
      return
    }
    const next = navigation.map((item) => (item.pageId === pageId ? { ...item, enabled } : item))
    await patchDraft({ website: { ...draft, navigation: next } }, { silent: true })
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Pages</CardTitle>
        <CardDescription>Home and Contact are always enabled.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-2">
        {navigation.map((item) => (
          <div key={item.pageId} className="flex items-center justify-between gap-3 rounded-md border px-3 py-2">
            <div>
              <p className="text-sm font-medium">{item.label}</p>
              <p className="text-muted-foreground text-xs">{item.pageId}</p>
            </div>
            <Switch
              checked={item.enabled}
              disabled={item.pageId === "home" || item.pageId === "contact"}
              onCheckedChange={(checked) => void toggle(item.pageId, checked)}
            />
          </div>
        ))}
      </CardContent>
    </Card>
  )
}

export function WebsiteAboutTab() {
  const { state, patchDraft } = usePortalBuilder()
  if (!state) {
    return null
  }
  const draft = websiteDraft(state)
  const about = draft.about ?? {}
  async function save(patch: Record<string, unknown>) {
    await patchDraft({ website: { ...draft, about: { ...about, ...patch } } }, { silent: true })
  }
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">About & school information</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <TextField label="Overview" value={about.overview ?? ""} onChange={(v) => void save({ overview: v })} />
        <Field label="Establishment year" value={about.establishmentYear ?? ""} onChange={(v) => void save({ establishmentYear: v })} />
        <TextField label="Vision" value={about.vision ?? ""} onChange={(v) => void save({ vision: v })} />
        <TextField label="Mission" value={about.mission ?? ""} onChange={(v) => void save({ mission: v })} />
      </CardContent>
    </Card>
  )
}

export function WebsiteAcademicsTab() {
  const { state, patchDraft } = usePortalBuilder()
  if (!state) {
    return null
  }
  const draft = websiteDraft(state)
  const academics = draft.academics ?? {}
  async function save(patch: Record<string, unknown>) {
    await patchDraft({ website: { ...draft, academics: { ...academics, ...patch } } }, { silent: true })
  }
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Academics content</CardTitle>
        <CardDescription>Board and class list are filled from School Setup when left blank and you save and publish.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <TextField
          label="Curriculum"
          value={academics.curriculum ?? ""}
          placeholder="e.g. CBSE curriculum from Classes 1–10, NCERT-aligned textbooks, and age-appropriate learning goals for each grade."
          onChange={(v) => void save({ curriculum: v })}
        />
        <TextField
          label="Teaching methodology"
          value={academics.methodology ?? ""}
          placeholder="e.g. Activity-based lessons, regular assessments, remedial support, and use of digital tools where they add value in the classroom."
          onChange={(v) => void save({ methodology: v })}
        />
        <TextField
          label="Co-curricular"
          value={academics.coCurricular ?? ""}
          placeholder="e.g. Sports teams, music and arts, clubs, assemblies, field visits, and programmes that build confidence and teamwork."
          onChange={(v) => void save({ coCurricular: v })}
        />
      </CardContent>
    </Card>
  )
}

export function WebsiteAdmissionsContentTab() {
  const { state, patchDraft } = usePortalBuilder()
  if (!state) {
    return null
  }
  const draft = websiteDraft(state)
  const admissions = draft.admissions ?? {}
  async function save(patch: Record<string, unknown>) {
    await patchDraft({ website: { ...draft, admissions: { ...admissions, ...patch } } }, { silent: true })
  }
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Admissions page content</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <TextField label="Eligibility" value={admissions.eligibility ?? ""} onChange={(v) => void save({ eligibility: v })} />
        <TextField label="Procedure" value={admissions.procedure ?? ""} onChange={(v) => void save({ procedure: v })} />
        <TextField label="Required documents" value={admissions.requiredDocuments ?? ""} onChange={(v) => void save({ requiredDocuments: v })} />
      </CardContent>
    </Card>
  )
}

export function WebsiteContactTab() {
  return <PortalBuilderSettingsTab />
}

export function WebsiteSeoTab() {
  return <PortalBuilderSeoTab />
}

export function WebsiteFacilitiesTab() {
  const [items, setItems] = useState<Array<Record<string, unknown>>>([])
  const [title, setTitle] = useState("")
  const [description, setDescription] = useState("")

  useEffect(() => {
    void fetchWebsiteFacilities().then((res) => setItems(res.facilities))
  }, [])

  async function addFacility() {
    if (!title.trim()) {
      return
    }
    await createWebsiteFacility({ title, description })
    toast.success("Facility added")
    setTitle("")
    setDescription("")
    const res = await fetchWebsiteFacilities()
    setItems(res.facilities)
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Facilities</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <Field label="Title" value={title} onChange={setTitle} />
        <TextField label="Description" value={description} onChange={setDescription} />
        <Button type="button" onClick={() => void addFacility()}>
          Add facility
        </Button>
        <ul className="space-y-2 text-sm">
          {items.map((item) => (
            <li key={String(item.id)} className="rounded-md border px-3 py-2">
              <p className="font-medium">{String(item.title)}</p>
              <p className="text-muted-foreground text-xs">{String(item.description ?? "")}</p>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  )
}

export function WebsiteAnnouncementsTab() {
  const [items, setItems] = useState<Array<Record<string, unknown>>>([])
  useEffect(() => {
    void fetchWebsiteAnnouncements().then((res) => setItems(res.announcements))
  }, [])
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Announcements</CardTitle>
      </CardHeader>
      <CardContent className="space-y-2 text-sm">
        {items.map((item) => (
          <div key={String(item.id)} className="rounded-md border px-3 py-2">
            <p className="font-medium">{String(item.title)}</p>
            <p className="text-muted-foreground text-xs">{item.published ? "On live site" : "Hidden"}</p>
          </div>
        ))}
        {items.length === 0 ? <p className="text-muted-foreground text-sm">No announcements yet.</p> : null}
      </CardContent>
    </Card>
  )
}

export function WebsitePreviewTab() {
  const { state } = usePortalBuilder()
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  useEffect(() => {
    void fetchWebsitePreview().then(() => setPreviewUrl(state?.urls.publicUrl ?? null))
  }, [state?.urls.publicUrl])
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Preview</CardTitle>
        <CardDescription>Preview matches the layout on the public site.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-2 text-sm">
        {previewUrl ? (
          <Link className="underline-offset-4 hover:underline" href={previewUrl} target="_blank">
            Open public site ({previewUrl})
          </Link>
        ) : null}
        <p className="text-muted-foreground">Use Save and publish when your content is ready.</p>
      </CardContent>
    </Card>
  )
}

function Field({
  label,
  value,
  onChange,
}: {
  label: string
  value: string
  onChange: (value: string) => void
}) {
  return (
    <div className="space-y-1">
      <Label>{label}</Label>
      <Input value={value} onChange={(event) => onChange(event.target.value)} />
    </div>
  )
}

function TextField({
  label,
  value,
  onChange,
  placeholder,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  placeholder?: string
}) {
  return (
    <div className="space-y-1">
      <Label>{label}</Label>
      <Textarea
        value={value}
        rows={4}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value)}
      />
    </div>
  )
}

function Toggle({
  label,
  checked,
  onCheckedChange,
}: {
  label: string
  checked: boolean
  onCheckedChange: (checked: boolean) => void
}) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-md border px-3 py-2">
      <Label>{label}</Label>
      <Switch checked={checked} onCheckedChange={onCheckedChange} />
    </div>
  )
}