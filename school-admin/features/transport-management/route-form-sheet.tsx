"use client"

import { useCallback, useEffect, useState } from "react"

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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { api } from "@/lib/api"
import { notifyApiFailure } from "@/lib/notify"
import { IconPlus } from "@tabler/icons-react"

import { AddStopForm, StopTimeline } from "./stop-timeline"
import { formatTransportApiError } from "./transport-api-error"
import type { RouteDetail, RouteSchedule, RouteStop, TransportScheduleType, VehicleListItem } from "./transport-types"

const scheduleLabels: Record<TransportScheduleType, string> = {
  morning_pickup: "Morning pickup",
  afternoon_drop: "Afternoon drop",
}

export type RouteFormState = {
  routeName: string
  routeCode: string
  description: string
  status: "active" | "inactive"
  vehicleId: string
  driverName: string
  driverMobile: string
  schedules: RouteSchedule[]
  allowEqualStopTimes: boolean
}

export function emptyRouteForm(): RouteFormState {
  return {
    routeName: "",
    routeCode: "",
    description: "",
    status: "active",
    vehicleId: "",
    driverName: "",
    driverMobile: "",
    schedules: [],
    allowEqualStopTimes: false,
  }
}

export function routeDetailToForm(route: RouteDetail): RouteFormState {
  return {
    routeName: route.routeName,
    routeCode: route.routeCode,
    description: route.description ?? "",
    status: route.status === "inactive" ? "inactive" : "active",
    vehicleId: route.vehicle?.id ?? "",
    driverName: route.driverName ?? "",
    driverMobile: route.driverMobile ?? "",
    schedules: route.schedules.map((s) => ({
      scheduleType: s.scheduleType,
      stops: s.stops.map((stop) => ({
        stopName: stop.stopName,
        arrivalTime: stop.arrivalTimeDisplay ?? stop.arrivalTime,
        sequence: stop.sequence,
        landmark: stop.landmark,
      })),
    })),
    allowEqualStopTimes: false,
  }
}

export function RouteFormSheet({
  open,
  onOpenChange,
  editingId,
  readOnly,
  initial,
  onSaved,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  editingId: string | null
  readOnly: boolean
  initial: RouteFormState
  onSaved: () => void
}) {
  const [form, setForm] = useState<RouteFormState>(initial)
  const [vehicles, setVehicles] = useState<VehicleListItem[]>([])
  const [pending, setPending] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const [activeSchedule, setActiveSchedule] = useState<TransportScheduleType>("morning_pickup")

  useEffect(() => {
    if (open) {
      setForm(initial)
      setFormError(null)
    }
  }, [open, initial])

  const loadVehicles = useCallback(async () => {
    try {
      const result = await api<{ vehicles: VehicleListItem[] }>("/transport/vehicles?pageSize=100&status=active")
      setVehicles(result.vehicles)
    } catch (caught) {
      notifyApiFailure(caught, "Vehicles could not be loaded")
    }
  }, [])

  useEffect(() => {
    if (open) void loadVehicles()
  }, [open, loadVehicles])

  async function suggestCode() {
    if (!form.routeName.trim()) return
    try {
      const result = await api<{ suggestedCode: string }>(
        `/transport/routes/suggest-code?${new URLSearchParams({ routeName: form.routeName.trim() }).toString()}`,
      )
      setForm((c) => ({ ...c, routeCode: result.suggestedCode }))
    } catch {
      // optional
    }
  }

  function ensureSchedule(type: TransportScheduleType) {
    setForm((c) => {
      if (c.schedules.some((s) => s.scheduleType === type)) {
        return c
      }
      return { ...c, schedules: [...c.schedules, { scheduleType: type, stops: [] }] }
    })
    setActiveSchedule(type)
  }

  function updateScheduleStops(type: TransportScheduleType, stops: RouteStop[]) {
    setForm((c) => ({
      ...c,
      schedules: c.schedules.map((s) => (s.scheduleType === type ? { ...s, stops } : s)),
    }))
  }

  function addStop(type: TransportScheduleType, stop: RouteStop) {
    setForm((c) => ({
      ...c,
      schedules: c.schedules.map((s) => {
        if (s.scheduleType !== type) return s
        const nextSequence = s.stops.length + 1
        return { ...s, stops: [...s.stops, { ...stop, sequence: nextSequence }] }
      }),
    }))
  }

  async function save(event: React.FormEvent) {
    event.preventDefault()
    setPending(true)
    setFormError(null)
    const payload = {
      routeName: form.routeName.trim(),
      routeCode: form.routeCode.trim(),
      description: form.description.trim() || undefined,
      status: form.status,
      vehicleId: form.vehicleId || null,
      driverName: form.driverName.trim() || undefined,
      driverMobile: form.driverMobile.trim() || undefined,
      schedules: form.schedules.map((s) => ({
        scheduleType: s.scheduleType,
        stops: s.stops.map((stop) => ({
          stopName: stop.stopName,
          arrivalTime: stop.arrivalTime,
          sequence: stop.sequence,
          landmark: stop.landmark?.trim() || undefined,
        })),
      })),
      allowEqualStopTimes: form.allowEqualStopTimes,
    }
    try {
      if (editingId) {
        await api(`/transport/routes/${editingId}`, { method: "PATCH", body: JSON.stringify(payload) })
      } else {
        await api("/transport/routes", { method: "POST", body: JSON.stringify(payload) })
      }
      onOpenChange(false)
      onSaved()
    } catch (caught) {
      setFormError(formatTransportApiError(caught))
    } finally {
      setPending(false)
    }
  }

  const morning = form.schedules.find((s) => s.scheduleType === "morning_pickup")
  const afternoon = form.schedules.find((s) => s.scheduleType === "afternoon_drop")

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-2xl">
        <SheetHeader>
          <SheetTitle>{readOnly ? "Route details" : editingId ? "Edit route" : "Create route"}</SheetTitle>
          <SheetDescription>Configure vehicle, driver, and independent morning and afternoon stop lists.</SheetDescription>
        </SheetHeader>
        {formError ? <p className="text-destructive px-4 text-sm">{formError}</p> : null}
        <form className="flex flex-col gap-6 px-4 py-4" onSubmit={(e) => void save(e)}>
          <section className="flex flex-col gap-3">
            <h3 className="text-sm font-semibold">Basic details</h3>
            <Field label="Route name" value={form.routeName} disabled={readOnly} required onChange={(v) => setForm((c) => ({ ...c, routeName: v }))} onBlur={() => !form.routeCode && void suggestCode()} />
            <CodeFieldRow label="Route code" required>
              <Input
                value={form.routeCode}
                disabled={readOnly}
                required
                onChange={(e) => setForm((c) => ({ ...c, routeCode: e.target.value.toUpperCase() }))}
              />
              {!readOnly ? (
                <Button type="button" size="sm" variant="outline" onClick={() => void suggestCode()}>
                  Suggest
                </Button>
              ) : null}
            </CodeFieldRow>
            <TextArea label="Description" value={form.description} disabled={readOnly} onChange={(v) => setForm((c) => ({ ...c, description: v }))} />
            <div className="flex flex-col gap-2">
              <Label>Status</Label>
              <select
                className="border-input bg-background h-9 w-full rounded-md border px-3 text-sm"
                disabled={readOnly}
                value={form.status}
                onChange={(e) => setForm((c) => ({ ...c, status: e.target.value as "active" | "inactive" }))}
              >
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </select>
            </div>
          </section>

          <section className="flex flex-col gap-3">
            <h3 className="text-sm font-semibold">Vehicle</h3>
            <div className="flex flex-col gap-2">
              <Label>Assigned vehicle (optional)</Label>
              <select
                className="border-input bg-background h-9 w-full rounded-md border px-3 text-sm"
                disabled={readOnly}
                value={form.vehicleId}
                onChange={(e) => setForm((c) => ({ ...c, vehicleId: e.target.value }))}
              >
                <option value="">Not assigned yet</option>
                {vehicles.map((vehicle) => (
                  <option key={vehicle.id} value={vehicle.id}>
                    {vehicle.registrationNumber} · {vehicle.vehicleType.replace("_", " ")} · {vehicle.seatingCapacity} seats
                  </option>
                ))}
              </select>
            </div>
          </section>

          <section className="flex flex-col gap-3">
            <h3 className="text-sm font-semibold">Driver</h3>
            <Field label="Driver name" value={form.driverName} disabled={readOnly} onChange={(v) => setForm((c) => ({ ...c, driverName: v }))} />
            <Field label="Mobile number" value={form.driverMobile} disabled={readOnly} onChange={(v) => setForm((c) => ({ ...c, driverMobile: v }))} placeholder="10-digit mobile" />
          </section>

          <section className="flex flex-col gap-3">
            <h3 className="text-sm font-semibold">Trip schedules</h3>
            {!readOnly ? (
              <div className="flex flex-wrap gap-2">
                {!morning ? (
                  <Button type="button" size="sm" variant="outline" onClick={() => ensureSchedule("morning_pickup")}>
                    <IconPlus data-icon="inline-start" />
                    Add morning pickup
                  </Button>
                ) : null}
                {!afternoon ? (
                  <Button type="button" size="sm" variant="outline" onClick={() => ensureSchedule("afternoon_drop")}>
                    <IconPlus data-icon="inline-start" />
                    Add afternoon drop
                  </Button>
                ) : null}
              </div>
            ) : null}
            {form.schedules.length === 0 ? (
              <p className="text-muted-foreground text-sm">Add at least one schedule with stops.</p>
            ) : (
              <Tabs value={activeSchedule} onValueChange={(v) => setActiveSchedule(v as TransportScheduleType)}>
                <TabsList>
                  {form.schedules.map((s) => (
                    <TabsTrigger key={s.scheduleType} value={s.scheduleType}>
                      {scheduleLabels[s.scheduleType]}
                    </TabsTrigger>
                  ))}
                </TabsList>
                {form.schedules.map((schedule) => (
                  <TabsContent key={schedule.scheduleType} value={schedule.scheduleType} className="flex flex-col gap-4">
                    <StopTimeline
                      stops={schedule.stops}
                      disabled={readOnly}
                      onChange={(stops) => updateScheduleStops(schedule.scheduleType, stops)}
                    />
                    {!readOnly ? (
                      <AddStopForm
                        disabled={pending}
                        nextSequence={schedule.stops.length + 1}
                        onAdd={(stop) => addStop(schedule.scheduleType, stop)}
                      />
                    ) : null}
                  </TabsContent>
                ))}
              </Tabs>
            )}
            {!readOnly ? (
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={form.allowEqualStopTimes}
                  onChange={(e) => setForm((c) => ({ ...c, allowEqualStopTimes: e.target.checked }))}
                />
                Allow equal arrival times at consecutive stops
              </label>
            ) : null}
          </section>

          <SheetFooter className="px-0">
            {readOnly ? (
              <Button type="button" onClick={() => onOpenChange(false)}>
                Close
              </Button>
            ) : (
              <>
                <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={pending || form.schedules.length === 0}>
                  {pending ? "Saving…" : editingId ? "Save route" : "Create route"}
                </Button>
              </>
            )}
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  )
}

function Field({
  label,
  value,
  onChange,
  onBlur,
  required,
  disabled,
  placeholder,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  onBlur?: () => void
  required?: boolean
  disabled?: boolean
  placeholder?: string
}) {
  const id = `route-${label.replace(/\s+/g, "-").toLowerCase()}`
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        value={value}
        required={required}
        disabled={disabled}
        placeholder={placeholder}
        onBlur={onBlur}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  )
}

function CodeFieldRow({ label, children, required }: { label: string; children: React.ReactNode; required?: boolean }) {
  return (
    <div className="flex flex-col gap-2">
      <Label>
        {label}
        {required ? <span className="text-destructive ml-0.5" aria-hidden>*</span> : null}
      </Label>
      <div className="flex gap-2">{children}</div>
    </div>
  )
}

function TextArea({
  label,
  value,
  onChange,
  disabled,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  disabled?: boolean
}) {
  return (
    <div className="flex flex-col gap-2">
      <Label>{label}</Label>
      <textarea
        className="border-input bg-background min-h-16 w-full rounded-md border px-3 py-2 text-sm"
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  )
}