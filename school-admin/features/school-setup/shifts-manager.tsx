"use client"

import { useEffect, useState } from "react"

import { StatusBadge } from "@/components/status-badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Time12Field } from "@/components/time-12-field"
import { api } from "@/lib/api"
import { ConfirmDialog } from "@/components/confirm-dialog"
import { ListEmptyState } from "@/components/list-empty-state"
import { notifyApiFailure, notifySuccess } from "@/lib/notify"
import { defaultTime12h, formatTime12h } from "@/lib/time"

type Shift = {
  id: string
  name: string
  code: string
  startTime: string
  endTime: string
  description: string | null
  status: string
}

const empty = {
  name: "",
  code: "",
  startTime: defaultTime12h(8, 0),
  endTime: defaultTime12h(14, 0),
  description: "",
}

export function ShiftsManager() {
  const [shifts, setShifts] = useState<Shift[]>([])
  const [loading, setLoading] = useState(true)
  const [pending, setPending] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [removeId, setRemoveId] = useState<string | null>(null)
  const [form, setForm] = useState(empty)

  async function load() {
    setLoading(true)
    try {
      const result = await api<{ shifts: Shift[] }>("/shifts")
      setShifts(result.shifts)
    } catch (caught) {
      notifyApiFailure(caught, "Shifts could not be loaded")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void load()
  }, [])

  function reset() {
    setEditingId(null)
    setForm(empty)
  }

  function beginEdit(shift: Shift) {
    setEditingId(shift.id)
    setForm({
      name: shift.name,
      code: shift.code,
      startTime: formatTime12h(shift.startTime),
      endTime: formatTime12h(shift.endTime),
      description: shift.description ?? "",
    })
  }

  async function save(event: React.FormEvent) {
    event.preventDefault()
    setPending(true)
    const body = {
      name: form.name.trim(),
      code: form.code.trim(),
      startTime: form.startTime,
      endTime: form.endTime,
      description: form.description.trim() || undefined,
    }
    try {
      if (editingId) {
        await api(`/shifts/${editingId}`, { method: "PATCH", body: JSON.stringify(body) })
        notifySuccess("Shift updated")
      } else {
        await api("/shifts", { method: "POST", body: JSON.stringify(body) })
        notifySuccess("Shift created")
      }
      reset()
      await load()
    } catch (caught) {
      notifyApiFailure(caught, editingId ? "Shift was not updated" : "Shift was not created")
    } finally {
      setPending(false)
    }
  }

  async function confirmRemove() {
    if (!removeId) {
      return
    }
    const id = removeId
    setPending(true)
    try {
      await api(`/shifts/${id}`, { method: "DELETE" })
      notifySuccess("Shift removed")
      setRemoveId(null)
      if (editingId === id) {
        reset()
      }
      await load()
    } catch (caught) {
      notifyApiFailure(caught, "Shift was not removed")
    } finally {
      setPending(false)
    }
  }

  return (
    <div className="flex max-w-4xl flex-col gap-6">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">{editingId ? "Edit shift" : "Add shift"}</CardTitle>
        </CardHeader>
        <CardContent>
          <form className="flex flex-col gap-4" onSubmit={(event) => void save(event)}>
            <div className="grid gap-4 md:grid-cols-2">
              <Field label="Name" value={form.name} onChange={(v) => setForm((c) => ({ ...c, name: v }))} />
              <Field label="Code" value={form.code} onChange={(v) => setForm((c) => ({ ...c, code: v }))} />
              <Time12Field
                id="shift-start"
                label="Start time"
                value={form.startTime}
                onChange={(v) => setForm((c) => ({ ...c, startTime: v }))}
              />
              <Time12Field
                id="shift-end"
                label="End time"
                value={form.endTime}
                onChange={(v) => setForm((c) => ({ ...c, endTime: v }))}
              />
            </div>
            <Field
              label="Description (optional)"
              required={false}
              value={form.description}
              onChange={(v) => setForm((c) => ({ ...c, description: v }))}
            />
            <div className="flex flex-wrap gap-2">
              <Button type="submit" disabled={pending}>
                {pending ? "Saving..." : editingId ? "Save changes" : "Create shift"}
              </Button>
              {editingId ? (
                <Button type="button" variant="outline" onClick={reset}>
                  Cancel
                </Button>
              ) : null}
            </div>
          </form>
        </CardContent>
      </Card>

      <div className="flex flex-col gap-3">
        <h2 className="text-lg font-medium">School shifts</h2>
        {loading ? <p className="text-muted-foreground text-sm">Loading shifts...</p> : null}
        {!loading && shifts.length === 0 ? (
          <ListEmptyState
            title="No shifts yet"
            description="Add a morning or afternoon shift using the form above."
          />
        ) : null}
        {shifts.map((shift) => (
          <Card key={shift.id}>
            <CardContent className="flex flex-col gap-3 pt-6 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-medium">{shift.name}</span>
                  <span className="text-muted-foreground text-sm">{shift.code}</span>
                  <StatusBadge value={shift.status} />
                </div>
                <p className="text-muted-foreground text-sm">
                  {formatTime12h(shift.startTime)} – {formatTime12h(shift.endTime)}
                </p>
                {shift.description ? <p className="text-sm">{shift.description}</p> : null}
              </div>
              <div className="flex flex-wrap gap-2">
                <Button type="button" size="sm" variant="outline" disabled={pending} onClick={() => beginEdit(shift)}>
                  Edit
                </Button>
                <Button type="button" size="sm" variant="outline" disabled={pending} onClick={() => setRemoveId(shift.id)}>
                  Remove
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
      <ConfirmDialog
        open={removeId !== null}
        onOpenChange={(open) => {
          if (!open && !pending) {
            setRemoveId(null)
          }
        }}
        title="Remove shift?"
        description="Timetables will use a new configuration when you build them."
        confirmLabel="Remove shift"
        pending={pending}
        onConfirm={confirmRemove}
      />
    </div>
  )
}

function Field({
  label,
  value,
  onChange,
  type = "text",
  required = true,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  type?: string
  required?: boolean
}) {
  const id = label.toLowerCase().replace(/[^a-z0-9]+/g, "-")
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id}>{label}</Label>
      <Input id={id} type={type} value={value} required={required} onChange={(event) => onChange(event.target.value)} />
    </div>
  )
}