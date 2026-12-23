"use client"

import Link from "next/link"
import { useMemo, useState } from "react"
import { IconDeviceDesktop, IconDeviceMobile, IconDeviceTablet } from "@tabler/icons-react"
import { toast } from "sonner"

import { StatusBadge } from "@/components/status-badge"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"
import {
  addAdmissionDomain,
  deleteAdmissionDomain,
  setPrimaryAdmissionDomain,
  upsertAdmissionCycle,
  verifyAdmissionDomain,
} from "@/lib/admissions/portal-builder-api"
import { formatDisplayDate } from "@/lib/format-display-date"
import { feePaiseToRupeesInput, rupeesToPaise } from "@/lib/money"

import { PortalBuilderPreview } from "./portal-builder-preview"
import { usePortalBuilder } from "./portal-builder-context"

const THEME_FIELDS = ["primary", "secondary", "muted", "accent", "background", "foreground", "border", "card", "destructive"] as const

export function PortalBuilderOverviewTab() {
  const { state } = usePortalBuilder()
  if (!state) {
    return null
  }
  const cycle = state.cycles[0] as {
    status?: string
    opensOn?: string | null
    closesOn?: string | null
  } | undefined
  const domain = state.domains.find((d) => d.isPrimary) ?? state.domains[0]
  const seo = (state.draft.settings as { seo?: { title?: string } }).seo

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Live site</CardTitle>
          <CardDescription>Use Save and publish at the top of this page to update the public admissions website.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge value={state.publication.hasPublished ? "active" : "inactive"} />
          </div>
          <p>
            <span className="text-muted-foreground">Public URL:</span>{" "}
            <Link className="underline-offset-4 hover:underline" href={state.urls.publicUrl} target="_blank">
              {state.urls.publicUrl}
            </Link>
          </p>
          <p>
            <span className="text-muted-foreground">Template:</span>{" "}
            {(state.draft.website as { templateId?: string }).templateId ?? "classic"}
          </p>
          <p>
            <span className="text-muted-foreground">Last updated:</span>{" "}
            {formatDisplayDate(state.publication.publishedAt?.slice(0, 10) ?? null)}
          </p>
          <p>
            <span className="text-muted-foreground">Admission year:</span> {state.academicYears[0]?.name ?? "-"}
          </p>
          <p>
            <span className="text-muted-foreground">Applications:</span>{" "}
            {cycle?.status === "open" ? "Open" : "Closed or not configured"} (
            {formatDisplayDate(cycle?.opensOn ?? null)} – {formatDisplayDate(cycle?.closesOn ?? null)})
          </p>
          <p>
            <span className="text-muted-foreground">Domain:</span>{" "}
            {(domain?.verificationStatus as string) ?? "Default MMK domain only"}
          </p>
          <p>
            <span className="text-muted-foreground">SEO:</span> {seo?.title ? "Configured" : "Missing title"}
          </p>
        </CardContent>
      </Card>
      <PortalBuilderPreview />
    </div>
  )
}

export function PortalBuilderTemplatesTab() {
  const { state, patchDraft } = usePortalBuilder()
  if (!state) {
    return null
  }
  const current = (state.draft.website as { templateId?: string }).templateId ?? "classic"
  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_1.2fr]">
      <TemplateGallery
        templates={state.templates}
        current={current}
        onSelect={async (templateId) => {
          await patchDraft({ templateId })
        }}
      />
      <PortalBuilderPreview />
    </div>
  )
}

function TemplateGallery({
  templates,
  current,
  onSelect,
}: {
  templates: Array<{ id: string; name: string; description: string; thumbnailAccent: string }>
  current: string
  onSelect: (id: string) => Promise<void>
}) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {templates.map((template) => (
        <button
          key={template.id}
          type="button"
          className="hover:bg-muted/60 rounded-xl border p-3 text-left transition-colors"
          onClick={() => void onSelect(template.id)}
        >
          <div className="mb-3 h-20 rounded-lg border" style={{ background: template.thumbnailAccent }} />
          <p className="font-medium">{template.name}</p>
          <p className="text-muted-foreground mt-1 text-xs">{template.description}</p>
          {current === template.id ? <Badge className="mt-2">Selected</Badge> : null}
        </button>
      ))}
    </div>
  )
}

export function PortalBuilderSectionsTab() {
  const { state, patchDraft } = usePortalBuilder()
  if (!state) {
    return null
  }
  const website = state.draft.website as { sections?: Array<Record<string, unknown>> }
  const sections = useMemo(() => website.sections ?? [], [website.sections])
  const draftWebsiteBase = state.draft.website as object

  async function updateSection(index: number, patch: Record<string, unknown>) {
    const next = sections.map((section, i) => (i === index ? { ...section, ...patch } : section))
    await patchDraft({ website: { ...draftWebsiteBase, sections: next } }, { silent: true })
  }

  async function moveSection(index: number, direction: -1 | 1) {
    const target = index + direction
    if (target < 0 || target >= sections.length) {
      return
    }
    const next = [...sections]
    const [item] = next.splice(index, 1)
    next.splice(target, 0, item!)
    await patchDraft({ website: { ...draftWebsiteBase, sections: next } }, { silent: true })
  }

  return (
    <div className="grid gap-4 xl:grid-cols-[1fr_1.2fr]">
      <div className="space-y-3">
        {sections.map((section, index) => (
          <Card key={String(section.id ?? index)}>
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between gap-2">
                <CardTitle className="text-sm capitalize">{String(section.type).replaceAll("_", " ")}</CardTitle>
                <div className="flex items-center gap-2">
                  <Switch
                    checked={section.enabled !== false}
                    onCheckedChange={(checked) => void updateSection(index, { enabled: checked })}
                  />
                  <Button type="button" size="sm" variant="outline" onClick={() => void moveSection(index, -1)}>
                    Up
                  </Button>
                  <Button type="button" size="sm" variant="outline" onClick={() => void moveSection(index, 1)}>
                    Down
                  </Button>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-2">
              {typeof section.headline === "string" || section.type === "hero" ? (
                <Input
                  value={String(section.headline ?? "")}
                  onChange={(e) => void updateSection(index, { headline: e.target.value })}
                  placeholder="Headline"
                />
              ) : null}
              {typeof section.text === "string" || section.type === "announcement" ? (
                <Textarea
                  value={String(section.text ?? section.body ?? "")}
                  onChange={(e) =>
                    void updateSection(index, section.type === "announcement" ? { text: e.target.value } : { body: e.target.value })
                  }
                />
              ) : null}
              {typeof section.title === "string" && section.type !== "hero" ? (
                <Input
                  value={String(section.title ?? "")}
                  onChange={(e) => void updateSection(index, { title: e.target.value })}
                  placeholder="Title"
                />
              ) : null}
            </CardContent>
          </Card>
        ))}
      </div>
      <PreviewWithViewport />
    </div>
  )
}

export function PortalBuilderThemeTab() {
  const { state, patchDraft } = usePortalBuilder()
  if (!state) {
    return null
  }
  const website = state.draft.website as { theme?: Record<string, string> }
  const theme = website.theme ?? {}
  const draftWebsiteBase = state.draft.website as object

  async function updateTheme(key: string, value: string) {
    await patchDraft(
      {
        website: {
          ...draftWebsiteBase,
          theme: { ...theme, [key]: value },
        },
      },
      { silent: true },
    )
  }

  return (
    <div className="grid gap-4 xl:grid-cols-[1fr_1.2fr]">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Theme tokens</CardTitle>
          <CardDescription>Use semantic oklch() colors. The preview updates as you edit; save and publish to go live.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2">
          {THEME_FIELDS.map((field) => (
            <div className="space-y-1" key={field}>
              <Label>{field}</Label>
              <Input
                value={theme[field] ?? ""}
                onChange={(e) => void updateTheme(field, e.target.value)}
                placeholder="oklch(0.45 0.12 250)"
              />
            </div>
          ))}
        </CardContent>
      </Card>
      <PreviewWithViewport />
    </div>
  )
}

export function PortalBuilderFormTab() {
  const { state, patchDraft } = usePortalBuilder()
  if (!state) {
    return null
  }
  const form = state.draft.formConfig as {
    fields?: Array<Record<string, unknown>>
    documents?: Array<Record<string, unknown>>
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Application form</CardTitle>
        <CardDescription>Configure fields parents see when applying. Save and publish to update the live form.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {(form.fields ?? []).map((field, index) => (
          <div className="flex flex-wrap items-center gap-3 rounded-lg border p-3" key={String(field.key)}>
            <Switch
              checked={field.enabled !== false}
              onCheckedChange={async (checked) => {
                const fields = [...(form.fields ?? [])]
                fields[index] = { ...field, enabled: checked }
                await patchDraft({ formConfig: { ...form, fields } }, { silent: true })
              }}
            />
            <Input
              className="max-w-xs"
              value={String(field.label ?? "")}
              onChange={async (e) => {
                const fields = [...(form.fields ?? [])]
                fields[index] = { ...field, label: e.target.value }
                await patchDraft({ formConfig: { ...form, fields } }, { silent: true })
              }}
            />
            <Badge variant="outline">{String(field.section)}</Badge>
            {field.required ? <Badge>Required</Badge> : null}
          </div>
        ))}
      </CardContent>
    </Card>
  )
}

export function PortalBuilderWorkflowTab() {
  const { state, refresh } = usePortalBuilder()
  const [yearId, setYearId] = useState("")
  const year = state?.academicYears.find((y) => y.id === yearId) ?? state?.academicYears[0]
  if (!state) {
    return null
  }
  const existing = state.cycles.find((c) => c.academicYearId === year?.id) as Record<string, unknown> | undefined

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Admission workflow</CardTitle>
        <CardDescription>Create admission cycles per academic year. Parents see open/close dates from the active cycle.</CardDescription>
      </CardHeader>
      <CardContent className="grid gap-4 md:grid-cols-2">
        <div className="space-y-2">
          <Label>Academic year</Label>
          <select
            className="border-input h-9 w-full rounded-lg border bg-transparent px-2 text-sm"
            value={year?.id ?? ""}
            onChange={(e) => setYearId(e.target.value)}
          >
            {state.academicYears.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
        </div>
        <WorkflowFields
          key={year?.id ?? "none"}
          academicYearId={year?.id ?? ""}
          grades={state.grades}
          initial={existing}
          onSaved={refresh}
        />
      </CardContent>
    </Card>
  )
}

function WorkflowFields({
  academicYearId,
  grades,
  initial,
  onSaved,
}: {
  academicYearId: string
  grades: Array<{ id: string; name: string }>
  initial?: Record<string, unknown>
  onSaved: () => Promise<void>
}) {
  const [opensOn, setOpensOn] = useState(String(initial?.opensOn ?? ""))
  const [closesOn, setClosesOn] = useState(String(initial?.closesOn ?? ""))
  const [feeEnabled, setFeeEnabled] = useState(Boolean(initial?.applicationFeeEnabled))
  const [feeRupees, setFeeRupees] = useState(() => feePaiseToRupeesInput(initial?.defaultApplicationFeePaise))
  const [selectedGrades, setSelectedGrades] = useState<string[]>(
    ((initial?.eligibleGradeIds as string[]) ?? grades.map((g) => g.id)) as string[],
  )

  return (
    <WorkflowForm
      academicYearId={academicYearId}
      opensOn={opensOn}
      closesOn={closesOn}
      feeEnabled={feeEnabled}
      feeRupees={feeRupees}
      selectedGrades={selectedGrades}
      grades={grades}
      setOpensOn={setOpensOn}
      setClosesOn={setClosesOn}
      setFeeEnabled={setFeeEnabled}
      setFeeRupees={setFeeRupees}
      setSelectedGrades={setSelectedGrades}
      onSaved={onSaved}
    />
  )
}

function WorkflowForm(props: {
  academicYearId: string
  opensOn: string
  closesOn: string
  feeEnabled: boolean
  feeRupees: string
  selectedGrades: string[]
  grades: Array<{ id: string; name: string }>
  setOpensOn: (v: string) => void
  setClosesOn: (v: string) => void
  setFeeEnabled: (v: boolean) => void
  setFeeRupees: (v: string) => void
  setSelectedGrades: (v: string[]) => void
  onSaved: () => Promise<void>
}) {
  return (
    <div className="space-y-3 md:col-span-2">
        <div className="grid gap-3 md:grid-cols-2">
          <WorkflowDateField label="Opens on" value={props.opensOn} onChange={props.setOpensOn} />
          <WorkflowDateField label="Closes on" value={props.closesOn} onChange={props.setClosesOn} />
        </div>
        <WorkflowFeeControls
          feeEnabled={props.feeEnabled}
          feeRupees={props.feeRupees}
          setFeeEnabled={props.setFeeEnabled}
          setFeeRupees={props.setFeeRupees}
        />
        <div className="space-y-2">
          <Label>Eligible classes</Label>
          <div className="flex flex-wrap gap-2">
            {props.grades.map((grade) => {
              const checked = props.selectedGrades.includes(grade.id)
              return (
                <Button
                  key={grade.id}
                  type="button"
                  size="sm"
                  variant={checked ? "default" : "outline"}
                  onClick={() =>
                    props.setSelectedGrades(
                      checked ? props.selectedGrades.filter((id) => id !== grade.id) : [...props.selectedGrades, grade.id],
                    )
                  }
                >
                  {grade.name}
                </Button>
              )
            })}
          </div>
        </div>
        <Button
          type="button"
          onClick={async () => {
            let defaultApplicationFeePaise: number | null = null
            if (props.feeEnabled) {
              if (!props.feeRupees.trim()) {
                toast.error("Enter the application fee in rupees.")
                return
              }
              try {
                defaultApplicationFeePaise = rupeesToPaise(props.feeRupees)
                if (defaultApplicationFeePaise <= 0) {
                  toast.error("Application fee must be greater than zero.")
                  return
                }
              } catch {
                toast.error("Enter a valid fee in rupees (up to 2 decimal places).")
                return
              }
            }
            await upsertAdmissionCycle({
              academicYearId: props.academicYearId,
              status: "open",
              opensOn: props.opensOn || undefined,
              closesOn: props.closesOn || undefined,
              applicationFeeEnabled: props.feeEnabled,
              defaultApplicationFeePaise,
              eligibleGradeIds: props.selectedGrades,
            })
            toast.success("Admission cycle saved.")
            await props.onSaved()
          }}
        >
          Save admission cycle
        </Button>
    </div>
  )
}

function WorkflowDateField({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <div className="space-y-2">
      <Label>{label}</Label>
      <Input type="date" value={value} onChange={(e) => onChange(e.target.value)} />
    </div>
  )
}

function WorkflowFeeControls({
  feeEnabled,
  feeRupees,
  setFeeEnabled,
  setFeeRupees,
}: {
  feeEnabled: boolean
  feeRupees: string
  setFeeEnabled: (v: boolean) => void
  setFeeRupees: (v: string) => void
}) {
  return (
    <div className="flex flex-wrap items-end gap-4">
      <div className="flex items-center gap-2 pb-2">
        <Switch checked={feeEnabled} onCheckedChange={setFeeEnabled} />
        <Label>Application fee enabled</Label>
      </div>
      {feeEnabled ? (
        <div className="space-y-1">
          <Label htmlFor="default-application-fee-inr">Default fee (INR)</Label>
          <div className="flex max-w-xs items-center gap-2">
            <span className="text-muted-foreground text-sm">₹</span>
            <Input
              id="default-application-fee-inr"
              type="text"
              inputMode="decimal"
              placeholder="500.00"
              value={feeRupees}
              onChange={(e) => setFeeRupees(e.target.value)}
              className="flex-1"
            />
          </div>
        </div>
      ) : null}
    </div>
  )
}

export function PortalBuilderDomainsTab() {
  const { state, refresh } = usePortalBuilder()
  const [hostname, setHostname] = useState("")
  const [adding, setAdding] = useState(false)
  if (!state) {
    return null
  }
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Domains</CardTitle>
        <CardDescription>
          Default MMK domain: {state.urls.defaultMmk}. Add a TXT record for verification before marking a custom domain
          primary. Public site URL after primary: {state.urls.publicUrl}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex flex-wrap gap-2">
          <Input value={hostname} onChange={(e) => setHostname(e.target.value)} placeholder="apply.schooldomain.edu.in" />
          <Button
            type="button"
            disabled={adding || !hostname.trim()}
            onClick={async () => {
              setAdding(true)
              try {
                await addAdmissionDomain(hostname)
                setHostname("")
                toast.success("Domain added. Configure DNS, then verify.")
                await refresh()
              } catch (error) {
                toast.error(error instanceof Error ? error.message : "Could not add domain.")
              } finally {
                setAdding(false)
              }
            }}
          >
            {adding ? "Adding…" : "Add domain"}
          </Button>
        </div>
        {state.domains.map((domain) => (
          <DomainCard key={String(domain.id)} domain={domain} refresh={refresh} />
        ))}
      </CardContent>
    </Card>
  )
}

function DomainCard({
  domain,
  refresh,
}: {
  domain: Record<string, unknown>
  refresh: () => Promise<void>
}) {
  const [verifying, setVerifying] = useState(false)
  const [makingPrimary, setMakingPrimary] = useState(false)
  const [removing, setRemoving] = useState(false)
  const isPrimary = domain.isPrimary === true
  const isVerified = domain.verificationStatus === "verified" || Boolean(domain.verifiedAt)
  const domainId = String(domain.id)
  const busy = verifying || makingPrimary || removing

  return (
    <div className="rounded-lg border p-3 text-sm">
      <div className="flex flex-wrap items-center gap-2">
        <p className="font-medium">{String(domain.hostname)}</p>
        {isPrimary ? <Badge variant="secondary">Primary</Badge> : null}
      </div>
      <p className="text-muted-foreground mt-1">
        Verification: {String(domain.verificationStatus)} · SSL: {String(domain.sslStatus)}
      </p>
      {domain.dnsHost ? (
        <div className="bg-muted mt-2 space-y-1 rounded-md p-2 font-mono text-xs">
          <p>
            <span className="text-muted-foreground font-sans">Type:</span> {String(domain.dnsRecordType)}
          </p>
          <p>
            <span className="text-muted-foreground font-sans">Host / name:</span> {String(domain.dnsHost)}
          </p>
          <p>
            <span className="text-muted-foreground font-sans">Value:</span> {String(domain.dnsValue)}
          </p>
          <p className="text-muted-foreground font-sans text-[11px] leading-snug">
            At your DNS host, the name is often the host without your zone suffix (for example{" "}
            <span className="font-mono">_mmk-admissions-verify.demo.admissions</span> when the zone is{" "}
            <span className="font-mono">mmkerp.com</span>).
          </p>
        </div>
      ) : null}
      <div className="mt-2 flex flex-wrap gap-2">
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={busy}
          onClick={async () => {
            setVerifying(true)
            try {
              await verifyAdmissionDomain(domainId)
              toast.success("Domain verified.")
              await refresh()
            } catch (error) {
              toast.error(error instanceof Error ? error.message : "Verification failed.")
            } finally {
              setVerifying(false)
            }
          }}
        >
          {verifying ? "Verifying…" : "Verify domain"}
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={busy || !isVerified || isPrimary}
          onClick={async () => {
            setMakingPrimary(true)
            try {
              await setPrimaryAdmissionDomain(domainId)
              toast.success("Primary domain updated.")
              await refresh()
            } catch (error) {
              toast.error(error instanceof Error ? error.message : "Could not set primary domain.")
            } finally {
              setMakingPrimary(false)
            }
          }}
        >
          {makingPrimary ? "Updating…" : "Make primary"}
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={busy}
          onClick={async () => {
            if (!window.confirm(`Remove ${String(domain.hostname)}?`)) {
              return
            }
            setRemoving(true)
            try {
              await deleteAdmissionDomain(domainId)
              toast.success("Domain removed.")
              await refresh()
            } catch (error) {
              toast.error(error instanceof Error ? error.message : "Could not remove domain.")
            } finally {
              setRemoving(false)
            }
          }}
        >
          {removing ? "Removing…" : "Remove"}
        </Button>
      </div>
    </div>
  )
}

export function PortalBuilderSeoTab() {
  const { state, patchDraft } = usePortalBuilder()
  if (!state) {
    return null
  }
  const settings = state.draft.settings as { seo?: Record<string, unknown>; general?: Record<string, unknown> }
  const seo = settings.seo ?? {}

  async function updateSeo(patch: Record<string, unknown>) {
    await patchDraft({ settings: { ...settings, seo: { ...seo, ...patch } } }, { silent: true })
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">SEO</CardTitle>
        <CardDescription>SEO metadata is rendered on the public admissions site after you save and publish.</CardDescription>
      </CardHeader>
      <CardContent className="grid gap-3 md:grid-cols-2">
        <SeoField label="Website title" value={String(seo.title ?? "")} onChange={(v) => void updateSeo({ title: v })} />
        <SeoField label="Canonical URL" value={String(seo.canonicalUrl ?? "")} onChange={(v) => void updateSeo({ canonicalUrl: v })} />
        <div className="md:col-span-2">
          <Label>Meta description</Label>
          <Textarea value={String(seo.description ?? "")} onChange={(e) => void updateSeo({ description: e.target.value })} />
        </div>
        <div className="flex items-center gap-2 md:col-span-2">
          <Switch checked={seo.indexable !== false} onCheckedChange={(checked) => void updateSeo({ indexable: checked })} />
          <Label>Allow search indexing when published</Label>
        </div>
      </CardContent>
    </Card>
  )
}

function SeoField({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <div className="space-y-2">
      <Label>{label}</Label>
      <Input value={value} onChange={(e) => onChange(e.target.value)} />
    </div>
  )
}

export function PortalBuilderSettingsTab() {
  const { state, patchDraft, persistDraft } = usePortalBuilder()
  const [savingToggle, setSavingToggle] = useState(false)
  if (!state) {
    return null
  }
  const settings = state.draft.settings as { general?: Record<string, unknown>; seo?: Record<string, unknown> }
  const general = settings.general ?? {}
  const publishedGeneral = (state.published.settings as { general?: Record<string, unknown> } | null)?.general ?? {}
  const liveApplicationsOn = publishedGeneral.applicationsEnabled !== false
  const draftApplicationsOn = general.applicationsEnabled !== false
  const livePendingPublish = draftApplicationsOn !== liveApplicationsOn || state.publication.hasUnpublishedChanges

  async function updateGeneral(patch: Record<string, unknown>) {
    const nextSettings = { ...settings, general: { ...general, ...patch } }
    await persistDraft({ settings: nextSettings })
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">General settings</CardTitle>
        <CardDescription>
          Disabling applications keeps the public website online while hiding Apply actions and blocking new application
          drafts. The live site uses the last published settings
          {livePendingPublish ? " (you have unpublished changes - use Save and publish)." : "."}
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-4 md:grid-cols-2">
        <div className="flex items-center gap-2 md:col-span-2">
          <Switch checked={general.websiteEnabled !== false} onCheckedChange={(v) => void updateGeneral({ websiteEnabled: v })} />
          <Label>Public website enabled</Label>
        </div>
        <div className="flex flex-col gap-2 md:col-span-2">
          <div className="flex items-center gap-2">
            <Switch
              checked={draftApplicationsOn}
              disabled={savingToggle}
              onCheckedChange={async (enabled) => {
                setSavingToggle(true)
                try {
                  await updateGeneral({ applicationsEnabled: enabled })
                  toast.success(
                    enabled
                      ? "Applications enabled in draft. Save and publish to update the live site."
                      : "Applications disabled in draft. Save and publish to close applications on the live site.",
                  )
                } finally {
                  setSavingToggle(false)
                }
              }}
            />
            <Label>Applications enabled</Label>
            {savingToggle ? <span className="text-muted-foreground text-xs">Saving…</span> : null}
          </div>
          <p className="text-muted-foreground text-xs">
            Live site now:{" "}
            <span className="font-medium text-foreground">{liveApplicationsOn ? "accepting applications" : "applications closed"}</span>
            {draftApplicationsOn !== liveApplicationsOn ? (
              <>
                {" "}
                · Draft:{" "}
                <span className="font-medium text-foreground">
                  {draftApplicationsOn ? "accepting applications" : "applications closed"}
                </span>
              </>
            ) : null}
          </p>
        </div>
        <div className="space-y-2">
          <Label>Public enquiry email</Label>
          <Input
            value={String(general.publicEnquiryEmail ?? "")}
            onChange={(e) => void patchDraft({ settings: { ...settings, general: { ...general, publicEnquiryEmail: e.target.value } } }, { silent: true })}
          />
        </div>
        <div className="space-y-2">
          <Label>Contact phone</Label>
          <Input
            value={String(general.contactPhone ?? "")}
            onChange={(e) => void patchDraft({ settings: { ...settings, general: { ...general, contactPhone: e.target.value } } }, { silent: true })}
          />
        </div>
        <div className="space-y-2 md:col-span-2">
          <Label>Contact address</Label>
          <Textarea
            value={String(general.contactAddress ?? "")}
            onChange={(e) => void patchDraft({ settings: { ...settings, general: { ...general, contactAddress: e.target.value } } }, { silent: true })}
          />
        </div>
      </CardContent>
    </Card>
  )
}

function PreviewWithViewport() {
  const { previewViewport, setPreviewViewport } = usePortalBuilder()
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        <Button type="button" size="sm" variant={previewViewport === "desktop" ? "default" : "outline"} onClick={() => setPreviewViewport("desktop")}>
          <IconDeviceDesktop className="size-4" /> Desktop
        </Button>
        <Button type="button" size="sm" variant={previewViewport === "tablet" ? "default" : "outline"} onClick={() => setPreviewViewport("tablet")}>
          <IconDeviceTablet className="size-4" /> Tablet
        </Button>
        <Button type="button" size="sm" variant={previewViewport === "mobile" ? "default" : "outline"} onClick={() => setPreviewViewport("mobile")}>
          <IconDeviceMobile className="size-4" /> Mobile
        </Button>
      </div>
      <PortalBuilderPreview />
    </div>
  )
}