"use client"

import { useEffect, useState } from "react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { api } from "@/lib/api"
import { notifyApiFailure, notifySuccess } from "@/lib/notify"

type PortalSeoSettings = {
  portalIntro: string
  seo: {
    title?: string
    description?: string
    canonicalUrl?: string
    indexable?: boolean
  }
  primaryOrigin: string
}

export function PortalPublicSeoEditor() {
  const [settings, setSettings] = useState<PortalSeoSettings | null>(null)
  const [pending, setPending] = useState(false)

  useEffect(() => {
    void api<{ settings: PortalSeoSettings }>("/portal-public/settings")
      .then((result) => setSettings(result.settings))
      .catch((caught) => notifyApiFailure(caught, "Portal SEO settings could not be loaded"))
  }, [])

  async function save(event: React.FormEvent) {
    event.preventDefault()
    if (!settings) {
      return
    }
    setPending(true)
    try {
      const result = await api<{ settings: PortalSeoSettings }>("/portal-public/settings", {
        method: "PATCH",
        body: JSON.stringify({
          portalIntro: settings.portalIntro,
          seo: {
            title: settings.seo.title || undefined,
            description: settings.seo.description || undefined,
            canonicalUrl: settings.seo.canonicalUrl || undefined,
            indexable: settings.seo.indexable !== false,
          },
        }),
      })
      setSettings(result.settings)
      notifySuccess("Portal SEO settings saved")
    } catch (caught) {
      notifyApiFailure(caught, "Portal SEO settings were not saved")
    } finally {
      setPending(false)
    }
  }

  if (!settings) {
    return <p className="text-muted-foreground text-sm">Loading portal SEO settings…</p>
  }

  return (
    <form className="flex flex-col gap-4 border-t pt-6" onSubmit={(event) => void save(event)}>
      <div>
        <h2 className="text-lg font-medium">Portal SEO &amp; public landing page</h2>
        <p className="text-muted-foreground mt-1 text-sm">
          Controls the public portal landing page, search indexing, and metadata on{" "}
          <span className="font-mono text-xs">{settings.primaryOrigin.replace(/^https:\/\//, "")}</span>.
        </p>
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="portal-intro">Portal introduction</Label>
        <Input
          id="portal-intro"
          value={settings.portalIntro}
          onChange={(event) => setSettings((current) => current && { ...current, portalIntro: event.target.value })}
          placeholder="Short welcome text for visitors before they sign in"
        />
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <div className="flex flex-col gap-2">
          <Label htmlFor="seo-title">SEO title override (optional)</Label>
          <Input
            id="seo-title"
            value={settings.seo.title ?? ""}
            onChange={(event) =>
              setSettings((current) =>
                current ? { ...current, seo: { ...current.seo, title: event.target.value } } : current,
              )
            }
          />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="seo-canonical">Canonical URL</Label>
          <Input
            id="seo-canonical"
            value={settings.seo.canonicalUrl ?? settings.primaryOrigin}
            onChange={(event) =>
              setSettings((current) =>
                current ? { ...current, seo: { ...current.seo, canonicalUrl: event.target.value } } : current,
              )
            }
          />
        </div>
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="seo-description">SEO description override (optional)</Label>
        <Input
          id="seo-description"
          value={settings.seo.description ?? ""}
          onChange={(event) =>
            setSettings((current) =>
              current ? { ...current, seo: { ...current.seo, description: event.target.value } } : current,
            )
          }
        />
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={settings.seo.indexable !== false}
          onChange={(event) =>
            setSettings((current) =>
              current ? { ...current, seo: { ...current.seo, indexable: event.target.checked } } : current,
            )
          }
        />
        Allow search engines to index public portal pages
      </label>
      <Button type="submit" disabled={pending} className="w-fit">
        {pending ? "Saving…" : "Save portal SEO"}
      </Button>
    </form>
  )
}