"use client"

import { useCallback, useEffect, useRef, useState } from "react"

import { Button, buttonVariants } from "@/components/ui/button"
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
import { cn } from "@/lib/utils"
import { notifyApiFailure, notifyError, notifySuccess } from "@/lib/notify"
import { IconPlus } from "@tabler/icons-react"

import { Checkbox } from "@/components/ui/checkbox"
import { AddStopForm, StopTimeline } from "./stop-timeline"
import { formatTransportApiError } from "./transport-api-error"
import {
  arrivalErrorsFromIssue,
  stopTimeErrorFromApiFailure,
  validateRouteScheduleStopTimes,
  type RouteStopArrivalErrors,
} from "./route-stop-time-validation"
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
  driverPhotoUploadId: string | null
  driverPhotoPreviewUrl: string | null
  driverPhotoTouched: boolean
  schedules: RouteSchedule[]
  allowEqualStopTimes: boolean
  /** Set when afternoon was filled from morning pickup (reverse); stops remain freely editable after. */
  afternoonSameAsMorningReversed: boolean
  enableDriverPortalAccount: boolean
  driverInitialPassword: string
  resetDriverPortalPassword: boolean
  driverPortal: import("./transport-types").DriverPortalSummary
}

function buildDriverPortalSavePayload(form: RouteFormState, editing: boolean): Record<string, unknown> {
  if (!editing) {
    if (!form.enableDriverPortalAccount) {
      return { enableDriverPortalAccount: false }
    }
    return {
      enableDriverPortalAccount: true,
      driverInitialPassword: form.driverInitialPassword || undefined,
    }
  }

  if (form.driverPortal) {
    const payload: Record<string, unknown> = {}
    if (!form.enableDriverPortalAccount) {
      payload.enableDriverPortalAccount = false
    }
    if (form.resetDriverPortalPassword) {
      payload.resetDriverPortalPassword = true
      payload.driverInitialPassword = form.driverInitialPassword || undefined
    } else if (form.driverInitialPassword) {
      payload.driverInitialPassword = form.driverInitialPassword
    }
    return payload
  }

  if (!form.enableDriverPortalAccount) {
    return {}
  }
  return {
    enableDriverPortalAccount: true,
    driverInitialPassword: form.driverInitialPassword || undefined,
  }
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
    driverPhotoUploadId: null,
    driverPhotoPreviewUrl: null,
    driverPhotoTouched: false,
    schedules: [],
    allowEqualStopTimes: false,
    afternoonSameAsMorningReversed: false,
    enableDriverPortalAccount: false,
    driverInitialPassword: "",
    resetDriverPortalPassword: false,
    driverPortal: null,
  }
}

function reversedMorningStops(stops: RouteStop[]): RouteStop[] {
  return [...stops]
    .reverse()
    .map((stop, index) => ({
      ...stop,
      sequence: index + 1,
    }))
}

function afternoonMirrorsMorningReversed(morningStops: RouteStop[], afternoonStops: RouteStop[]) {
  if (morningStops.length === 0 || morningStops.length !== afternoonStops.length) {
    return false
  }
  const expected = reversedMorningStops(morningStops)
  return expected.every(
    (stop, index) =>
      stop.stopName === afternoonStops[index]?.stopName &&
      stop.arrivalTime === afternoonStops[index]?.arrivalTime &&
      (stop.landmark ?? "") === (afternoonStops[index]?.landmark ?? ""),
  )
}

function withAfternoonFromMorning(form: RouteFormState): RouteFormState {
  if (!form.afternoonSameAsMorningReversed) {
    return form
  }
  const morning = form.schedules.find((s) => s.scheduleType === "morning_pickup")
  if (!morning) {
    return form
  }
  let schedules = form.schedules
  if (!schedules.some((s) => s.scheduleType === "afternoon_drop")) {
    schedules = [...schedules, { scheduleType: "afternoon_drop", stops: [] }]
  }
  const mirrored = reversedMorningStops(morning.stops)
  return {
    ...form,
    schedules: schedules.map((s) =>
      s.scheduleType === "afternoon_drop" ? { ...s, stops: mirrored } : s,
    ),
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
    driverPhotoUploadId: null,
    driverPhotoPreviewUrl: route.driverPhotoUrl ?? null,
    driverPhotoTouched: false,
    enableDriverPortalAccount: Boolean(route.driverPortal?.status === "active"),
    driverInitialPassword: "",
    resetDriverPortalPassword: false,
    driverPortal: route.driverPortal ?? null,
    schedules: route.schedules.map((s) => ({
      scheduleType: s.scheduleType,
      stops: s.stops.map((stop) => ({
        stopName: stop.stopName,
        arrivalTime: stop.arrivalTimeDisplay ?? stop.arrivalTime,
        sequence: stop.sequence,
        landmark: stop.landmark,
        latitude: stop.latitude ?? null,
        longitude: stop.longitude ?? null,
      })),
    })),
    allowEqualStopTimes: false,
    afternoonSameAsMorningReversed: afternoonMirrorsMorningReversed(
      route.schedules.find((s) => s.scheduleType === "morning_pickup")?.stops ?? [],
      route.schedules.find((s) => s.scheduleType === "afternoon_drop")?.stops ?? [],
    ),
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
  const [generalFormError, setGeneralFormError] = useState<string | null>(null)
  const [stopArrivalErrors, setStopArrivalErrors] = useState<RouteStopArrivalErrors>({})
  const [activeSchedule, setActiveSchedule] = useState<TransportScheduleType>("morning_pickup")
  const [photoUploading, setPhotoUploading] = useState(false)
  const photoUploadPending = useRef(false)

  useEffect(() => {
    if (open) {
      setForm(initial)
      setGeneralFormError(null)
      setStopArrivalErrors({})
    }
  }, [open, initial])

  function clearScheduleStopErrors(scheduleType: TransportScheduleType) {
    setStopArrivalErrors((current) => {
      if (!current[scheduleType]) {
        return current
      }
      const next = { ...current }
      delete next[scheduleType]
      return next
    })
  }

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
    clearScheduleStopErrors(type)
    setGeneralFormError(null)
    setForm((current) => ({
      ...current,
      schedules: current.schedules.map((s) => (s.scheduleType === type ? { ...s, stops } : s)),
    }))
  }

  function addStop(type: TransportScheduleType, stop: RouteStop) {
    clearScheduleStopErrors(type)
    setGeneralFormError(null)
    setForm((current) => ({
      ...current,
      schedules: current.schedules.map((s) => {
        if (s.scheduleType !== type) return s
        const nextSequence = s.stops.length + 1
        return { ...s, stops: [...s.stops, { ...stop, sequence: nextSequence }] }
      }),
    }))
  }

  function setAfternoonSameAsMorningReversed(enabled: boolean) {
    setForm((current) => {
      const next: RouteFormState = { ...current, afternoonSameAsMorningReversed: enabled }
      if (!enabled) {
        return next
      }
      let schedules = next.schedules
      if (!schedules.some((s) => s.scheduleType === "afternoon_drop")) {
        schedules = [...schedules, { scheduleType: "afternoon_drop", stops: [] }]
      }
      return withAfternoonFromMorning({ ...next, schedules })
    })
  }

  async function uploadDriverPhoto(file: File | undefined) {
    if (!file || readOnly || photoUploadPending.current) {
      return
    }
    const allowed = ["image/png", "image/jpeg", "image/webp"]
    if (!allowed.includes(file.type)) {
      notifyError("Photo not uploaded", "Use PNG, JPEG, or WebP.")
      return
    }
    if (file.size > 2_000_000) {
      notifyError("Photo not uploaded", "Choose an image under 2 MB.")
      return
    }
    photoUploadPending.current = true
    setPhotoUploading(true)
    try {
      const started = await api<{
        uploadId: string
        presigned: { url: string; headers?: Record<string, string> } | null
        multipart: boolean
      }>("/transport/driver-photo-uploads", {
        method: "POST",
        body: JSON.stringify({ contentType: file.type, contentLength: file.size }),
      })
      if (!started.presigned || started.multipart) {
        notifyError("Photo not uploaded", "Choose a smaller image.")
        return
      }
      const uploaded = await fetch(started.presigned.url, {
        method: "PUT",
        headers: started.presigned.headers,
        body: file,
      })
      if (!uploaded.ok) {
        notifyError("Photo not uploaded", "The file could not be saved.")
        return
      }
      await api(`/transport/driver-photo-uploads/${started.uploadId}/complete`, { method: "POST", body: "{}" })
      const preview = URL.createObjectURL(file)
      setForm((current) => ({
        ...current,
        driverPhotoUploadId: started.uploadId,
        driverPhotoPreviewUrl: preview,
        driverPhotoTouched: true,
      }))
      notifySuccess("Driver photo uploaded")
    } catch (caught) {
      notifyApiFailure(caught, "Driver photo was not uploaded")
    } finally {
      photoUploadPending.current = false
      setPhotoUploading(false)
    }
  }

  function removeDriverPhoto() {
    setForm((current) => ({
      ...current,
      driverPhotoUploadId: null,
      driverPhotoPreviewUrl: null,
      driverPhotoTouched: true,
    }))
  }

  async function save(event: React.FormEvent) {
    event.preventDefault()
    setPending(true)
    setGeneralFormError(null)
    setStopArrivalErrors({})

    const stopTimeIssue = validateRouteScheduleStopTimes(form.schedules, form.allowEqualStopTimes)
    if (stopTimeIssue) {
      setStopArrivalErrors(arrivalErrorsFromIssue(stopTimeIssue.scheduleType, stopTimeIssue.issue))
      setActiveSchedule(stopTimeIssue.scheduleType)
      setPending(false)
      return
    }

    const driverPhotoPayload =
      form.driverPhotoUploadId !== null
        ? { driverPhotoUploadId: form.driverPhotoUploadId }
        : editingId && form.driverPhotoTouched
          ? { driverPhotoUploadId: null }
          : {}
    const driverPortalPayload = buildDriverPortalSavePayload(form, Boolean(editingId))

    if (
      form.enableDriverPortalAccount &&
      !form.driverPortal &&
      (!form.driverInitialPassword || form.driverInitialPassword.length < 8)
    ) {
      setGeneralFormError("Initial password must be at least 8 characters.")
      setPending(false)
      return
    }
    if (form.resetDriverPortalPassword && form.driverInitialPassword.length < 8) {
      setGeneralFormError("Enter a new password of at least 8 characters to reset the driver app password.")
      setPending(false)
      return
    }

    const payload = {
      routeName: form.routeName.trim(),
      routeCode: form.routeCode.trim(),
      description: form.description.trim() || undefined,
      status: form.status,
      vehicleId: form.vehicleId || null,
      driverName: form.driverName.trim() || undefined,
      driverMobile: form.driverMobile.trim() || undefined,
      ...driverPhotoPayload,
      schedules: form.schedules.map((s) => ({
        scheduleType: s.scheduleType,
        stops: s.stops.map((stop) => ({
          stopName: stop.stopName,
          arrivalTime: stop.arrivalTime,
          sequence: stop.sequence,
          landmark: stop.landmark?.trim() || undefined,
          latitude: stop.latitude ?? undefined,
          longitude: stop.longitude ?? undefined,
        })),
      })),
      allowEqualStopTimes: form.allowEqualStopTimes,
      ...driverPortalPayload,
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
      const inlineStopError = stopTimeErrorFromApiFailure(caught, form.schedules)
      if (inlineStopError) {
        setStopArrivalErrors({
          [inlineStopError.scheduleType]: { [inlineStopError.sequence]: inlineStopError.message },
        })
        setActiveSchedule(inlineStopError.scheduleType)
        setGeneralFormError(null)
      } else {
        setGeneralFormError(formatTransportApiError(caught))
      }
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
            <DriverPhotoField
              previewUrl={form.driverPhotoPreviewUrl}
              disabled={readOnly}
              uploading={photoUploading}
              saving={pending}
              onFile={(file) => void uploadDriverPhoto(file)}
              onRemove={removeDriverPhoto}
            />
            {readOnly && form.driverPortal ? (
              <div className="bg-muted/40 rounded-md border p-3 text-sm">
                <p className="font-medium">Driver app login</p>
                <p className="text-muted-foreground mt-1">
                  Mobile: {form.driverPortal.loginUsername} · Status: {form.driverPortal.status}
                </p>
                {form.driverPortal.lastLoginAt ? (
                  <p className="text-muted-foreground text-xs">
                    Last login {new Date(form.driverPortal.lastLoginAt).toLocaleString()}
                  </p>
                ) : null}
              </div>
            ) : null}
            {!readOnly ? (
              <>
                {editingId && form.driverPortal ? (
                  <div className="bg-muted/40 rounded-md border p-3 text-sm">
                    <p className="font-medium">Driver app login</p>
                    <p className="text-muted-foreground mt-1">
                      Mobile: {form.driverPortal.loginUsername} · Status: {form.driverPortal.status}
                    </p>
                    {form.driverPortal.lastLoginAt ? (
                      <p className="text-muted-foreground text-xs">
                        Last login {new Date(form.driverPortal.lastLoginAt).toLocaleString()}
                      </p>
                    ) : null}
                  </div>
                ) : null}
                <label className="flex items-start gap-2 text-sm">
                  <Checkbox
                    checked={form.enableDriverPortalAccount}
                    onCheckedChange={(v) =>
                      setForm((c) => ({
                        ...c,
                        enableDriverPortalAccount: v === true,
                        driverInitialPassword: v === true ? c.driverInitialPassword : "",
                        resetDriverPortalPassword: v === true ? c.resetDriverPortalPassword : false,
                      }))
                    }
                  />
                  <span>
                    <span className="font-medium">
                      {form.driverPortal ? "Driver portal login enabled" : "Create driver portal login"}
                    </span>
                    <span className="text-muted-foreground block text-xs">
                      {form.driverPortal
                        ? "Uncheck to disable this driver’s app access. Password is not required when you only change route or stop details."
                        : "Allow this driver to access the MMK Driver App using their school credentials."}
                    </span>
                  </span>
                </label>
                {form.enableDriverPortalAccount && !form.driverPortal ? (
                  <Field
                    label="Initial password"
                    type="password"
                    value={form.driverInitialPassword}
                    onChange={(v) => setForm((c) => ({ ...c, driverInitialPassword: v }))}
                    placeholder="At least 8 characters"
                  />
                ) : null}
                {editingId && form.driverPortal && form.enableDriverPortalAccount ? (
                  <>
                    <label className="flex items-center gap-2 text-sm">
                      <Checkbox
                        checked={form.resetDriverPortalPassword}
                        onCheckedChange={(v) =>
                          setForm((c) => ({
                            ...c,
                            resetDriverPortalPassword: v === true,
                            driverInitialPassword: v === true ? c.driverInitialPassword : "",
                          }))
                        }
                      />
                      Reset driver app password
                    </label>
                    {form.resetDriverPortalPassword ? (
                      <Field
                        label="New password"
                        type="password"
                        value={form.driverInitialPassword}
                        onChange={(v) => setForm((c) => ({ ...c, driverInitialPassword: v }))}
                        placeholder="At least 8 characters"
                      />
                    ) : null}
                  </>
                ) : null}
              </>
            ) : null}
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
                {form.schedules.map((schedule) => {
                  const morningStops = morning?.stops ?? []

                  return (
                    <TabsContent
                      key={schedule.scheduleType}
                      value={schedule.scheduleType}
                      className="flex flex-col gap-4"
                    >
                      {schedule.scheduleType === "afternoon_drop" && !readOnly && morning ? (
                        <div className="border-border bg-muted/30 flex flex-col gap-2 rounded-lg border p-3">
                          <div className="flex items-start gap-2">
                            <Checkbox
                              id="afternoon-same-as-morning"
                              checked={form.afternoonSameAsMorningReversed}
                              className={morningStops.length === 0 ? "pointer-events-none opacity-50" : undefined}
                              onCheckedChange={(checked) => {
                                if (morningStops.length === 0) return
                                setAfternoonSameAsMorningReversed(checked)
                              }}
                              aria-label="Same stops as morning pickup in reverse order"
                            />
                            <div className="flex flex-col gap-0.5">
                              <Label htmlFor="afternoon-same-as-morning" className="cursor-pointer font-medium">
                                Same stops as morning pickup (reverse order)
                              </Label>
                              <p className="text-muted-foreground text-xs leading-snug">
                                Turn on to fill afternoon drop from morning pickup in reverse order. After that you can
                                change stop names, times, and landmarks below, or add more stops manually.
                              </p>
                              {morningStops.length === 0 ? (
                                <p className="text-muted-foreground text-xs">Add morning pickup stops first.</p>
                              ) : null}
                            </div>
                          </div>
                        </div>
                      ) : null}
                      {schedule.scheduleType === "afternoon_drop" && !readOnly && morning ? (
                        <div className="flex items-center gap-3">
                          <div className="border-border flex-1 border-t" />
                          <span className="text-muted-foreground text-xs font-medium uppercase tracking-wide">or</span>
                          <div className="border-border flex-1 border-t" />
                        </div>
                      ) : null}
                      {schedule.scheduleType === "afternoon_drop" && readOnly && form.afternoonSameAsMorningReversed ? (
                        <p className="text-muted-foreground text-xs">
                          Same stops as morning pickup, in reverse order.
                        </p>
                      ) : null}
                      <StopTimeline
                        stops={schedule.stops}
                        disabled={readOnly}
                        arrivalTimeErrors={stopArrivalErrors[schedule.scheduleType]}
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
                  )
                })}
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

          {generalFormError ? <p className="text-destructive text-sm">{generalFormError}</p> : null}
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
  type,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  onBlur?: () => void
  required?: boolean
  disabled?: boolean
  placeholder?: string
  type?: string
}) {
  const id = `route-${label.replace(/\s+/g, "-").toLowerCase()}`
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        type={type}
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

function DriverPhotoField({
  previewUrl,
  disabled,
  uploading,
  saving,
  onFile,
  onRemove,
}: {
  previewUrl: string | null
  disabled?: boolean
  uploading: boolean
  saving: boolean
  onFile: (file: File | undefined) => void
  onRemove: () => void
}) {
  return (
    <div className="flex flex-col gap-2">
      <Label>Driver photo (optional)</Label>
      <div className="flex flex-wrap items-center gap-3">
        <div className="bg-muted size-24 shrink-0 overflow-hidden rounded-md border">
          {previewUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={previewUrl} alt="" className="size-full object-cover" />
          ) : (
            <div className="text-muted-foreground flex size-full items-center justify-center text-xs">No photo</div>
          )}
        </div>
        {disabled ? null : (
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
                onChange={(e) => {
                  onFile(e.target.files?.[0])
                  e.target.value = ""
                }}
              />
            </label>
            {previewUrl ? (
              <Button type="button" variant="ghost" size="sm" disabled={uploading || saving} onClick={onRemove}>
                Remove photo
              </Button>
            ) : null}
          </div>
        )}
      </div>
    </div>
  )
}