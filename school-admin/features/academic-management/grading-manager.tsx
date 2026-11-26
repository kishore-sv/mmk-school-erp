"use client"

import { useEffect, useState } from "react"

import { ConfirmDialog } from "@/components/confirm-dialog"
import { ListEmptyState } from "@/components/list-empty-state"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { api } from "@/lib/api"
import { notifyApiFailure, notifySuccess } from "@/lib/notify"

type Band = {
  id: string
  label: string
  minPercentage: string
  maxPercentage: string
  displayOrder: number
  description: string | null
}

type GradingPayload = {
  settings: { passPercentage: string; updatedAt: string }
  bands: Band[]
}

const emptyBand = {
  label: "",
  minPercentage: "",
  maxPercentage: "",
  displayOrder: "0",
  description: "",
}

export function GradingManager() {
  const [passPercentage, setPassPercentage] = useState("35")
  const [bands, setBands] = useState<Band[]>([])
  const [loading, setLoading] = useState(true)
  const [pending, setPending] = useState(false)
  const [editingBandId, setEditingBandId] = useState<string | null>(null)
  const [removeBandId, setRemoveBandId] = useState<string | null>(null)
  const [bandForm, setBandForm] = useState(emptyBand)

  async function load() {
    setLoading(true)
    try {
      const result = await api<GradingPayload>("/grading")
      setPassPercentage(result.settings.passPercentage)
      setBands(result.bands)
    } catch (caught) {
      notifyApiFailure(caught, "Grading settings could not be loaded")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void load()
  }, [])

  async function savePassPercentage(event: React.FormEvent) {
    event.preventDefault()
    setPending(true)
    try {
      const result = await api<{ settings: { passPercentage: string } }>("/grading/settings", {
        method: "PATCH",
        body: JSON.stringify({ passPercentage: Number.parseFloat(passPercentage) }),
      })
      setPassPercentage(result.settings.passPercentage)
      notifySuccess("Pass percentage updated")
    } catch (caught) {
      notifyApiFailure(caught, "Pass percentage was not updated")
    } finally {
      setPending(false)
    }
  }

  function resetBand() {
    setEditingBandId(null)
    setBandForm(emptyBand)
  }

  function beginEditBand(band: Band) {
    setEditingBandId(band.id)
    setBandForm({
      label: band.label,
      minPercentage: band.minPercentage,
      maxPercentage: band.maxPercentage,
      displayOrder: String(band.displayOrder),
      description: band.description ?? "",
    })
  }

  async function saveBand(event: React.FormEvent) {
    event.preventDefault()
    setPending(true)
    const body = {
      label: bandForm.label.trim(),
      minPercentage: Number.parseFloat(bandForm.minPercentage),
      maxPercentage: Number.parseFloat(bandForm.maxPercentage),
      displayOrder: Number.parseInt(bandForm.displayOrder, 10) || 0,
      description: bandForm.description.trim() || undefined,
    }
    try {
      if (editingBandId) {
        await api(`/grading/bands/${editingBandId}`, { method: "PATCH", body: JSON.stringify(body) })
        notifySuccess("Grade band updated")
      } else {
        await api("/grading/bands", { method: "POST", body: JSON.stringify(body) })
        notifySuccess("Grade band added")
      }
      resetBand()
      await load()
    } catch (caught) {
      notifyApiFailure(caught, editingBandId ? "Grade band was not updated" : "Grade band was not added")
    } finally {
      setPending(false)
    }
  }

  async function confirmRemoveBand() {
    if (!removeBandId) {
      return
    }
    const id = removeBandId
    setPending(true)
    try {
      await api(`/grading/bands/${id}`, { method: "DELETE" })
      notifySuccess("Grade band removed")
      setRemoveBandId(null)
      if (editingBandId === id) {
        resetBand()
      }
      await load()
    } catch (caught) {
      notifyApiFailure(caught, "Grade band was not removed")
    } finally {
      setPending(false)
    }
  }

  return (
    <div className="flex max-w-4xl flex-col gap-6">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Promotion and pass rules</CardTitle>
        </CardHeader>
        <CardContent>
          <form className="flex max-w-sm flex-col gap-4" onSubmit={(event) => void savePassPercentage(event)}>
            <div className="flex flex-col gap-2">
              <Label htmlFor="pass-percentage">Minimum pass percentage</Label>
              <Input
                id="pass-percentage"
                type="number"
                step="0.01"
                min={0}
                max={100}
                required
                value={passPercentage}
                onChange={(event) => setPassPercentage(event.target.value)}
              />
            </div>
            <Button type="submit" disabled={pending}>
              {pending ? "Saving..." : "Save pass percentage"}
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">{editingBandId ? "Edit grade band" : "Add grade band"}</CardTitle>
        </CardHeader>
        <CardContent>
          <form className="flex flex-col gap-4" onSubmit={(event) => void saveBand(event)}>
            <div className="grid gap-4 md:grid-cols-2">
              <Field label="Label" value={bandForm.label} onChange={(v) => setBandForm((c) => ({ ...c, label: v }))} />
              <Field
                label="Display order"
                type="number"
                value={bandForm.displayOrder}
                onChange={(v) => setBandForm((c) => ({ ...c, displayOrder: v }))}
              />
              <Field
                label="Min %"
                type="number"
                step="0.01"
                value={bandForm.minPercentage}
                onChange={(v) => setBandForm((c) => ({ ...c, minPercentage: v }))}
              />
              <Field
                label="Max %"
                type="number"
                step="0.01"
                value={bandForm.maxPercentage}
                onChange={(v) => setBandForm((c) => ({ ...c, maxPercentage: v }))}
              />
            </div>
            <Field
              label="Description (optional)"
              required={false}
              value={bandForm.description}
              onChange={(v) => setBandForm((c) => ({ ...c, description: v }))}
            />
            <div className="flex flex-wrap gap-2">
              <Button type="submit" disabled={pending}>
                {pending ? "Saving..." : editingBandId ? "Save band" : "Add band"}
              </Button>
              {editingBandId ? (
                <Button type="button" variant="outline" onClick={resetBand}>
                  Cancel
                </Button>
              ) : null}
            </div>
          </form>
        </CardContent>
      </Card>

      <div className="flex flex-col gap-3">
        <h2 className="text-lg font-medium">Grading scale</h2>
        {loading ? <p className="text-muted-foreground text-sm">Loading grading scale...</p> : null}
        {!loading && bands.length === 0 ? (
          <ListEmptyState title="No grade bands yet" description="Bands are created automatically on first visit, or add one above." />
        ) : null}
        {bands.map((band) => (
          <Card key={band.id}>
            <CardContent className="flex flex-col gap-3 pt-6 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-medium text-lg">{band.label}</span>
                  <span className="text-muted-foreground text-sm">
                    {band.minPercentage}% – {band.maxPercentage}%
                  </span>
                </div>
                {band.description ? <p className="text-sm">{band.description}</p> : null}
              </div>
              <div className="flex flex-wrap gap-2">
                <Button type="button" size="sm" variant="outline" disabled={pending} onClick={() => beginEditBand(band)}>
                  Edit
                </Button>
                <Button type="button" size="sm" variant="outline" disabled={pending} onClick={() => setRemoveBandId(band.id)}>
                  Remove
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <ConfirmDialog
        open={removeBandId !== null}
        onOpenChange={(open) => {
          if (!open && !pending) {
            setRemoveBandId(null)
          }
        }}
        title="Remove grade band?"
        description="Reports and exams will need another band that covers this percentage range."
        confirmLabel="Remove band"
        pending={pending}
        onConfirm={confirmRemoveBand}
      />
    </div>
  )
}

function Field({
  label,
  value,
  onChange,
  type = "text",
  step,
  required = true,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  type?: string
  step?: string
  required?: boolean
}) {
  const id = label.toLowerCase().replace(/[^a-z0-9]+/g, "-")
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        type={type}
        step={step}
        value={value}
        required={required}
        onChange={(event) => onChange(event.target.value)}
      />
    </div>
  )
}