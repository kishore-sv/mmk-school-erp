"use client"

import { useState } from "react"

import { Time12Field } from "@/components/time-12-field"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { formatTime12h } from "@/lib/time"
import { IconArrowDown, IconArrowUp, IconPencil, IconTrash } from "@tabler/icons-react"

import type { RouteStop } from "./transport-types"

function Field({
  label,
  children,
  required,
  className,
}: {
  label: string
  children: React.ReactNode
  required?: boolean
  className?: string
}) {
  return (
    <div className={`flex flex-col gap-2 ${className ?? ""}`}>
      <Label>
        {label}
        {required ? <span className="text-destructive ml-0.5" aria-hidden>*</span> : null}
      </Label>
      {children}
    </div>
  )
}

function StopFields({
  stop,
  onUpdate,
  disabled,
  arrivalTimeError,
}: {
  stop: RouteStop
  onUpdate: (patch: Partial<RouteStop>) => void
  disabled?: boolean
  arrivalTimeError?: string | null
}) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <Field label="Stop name" required>
        <Input
          value={stop.stopName}
          disabled={disabled}
          onChange={(event) => onUpdate({ stopName: event.target.value })}
          required
        />
      </Field>
      <Time12Field
        id={`stop-time-${stop.sequence}`}
        label="Arrival time"
        value={stop.arrivalTime}
        error={arrivalTimeError}
        disabled={disabled}
        onChange={(value) => onUpdate({ arrivalTime: value })}
      />
      <Field label="Landmark (optional)" className="sm:col-span-2">
        <Input
          value={stop.landmark ?? ""}
          disabled={disabled}
          onChange={(event) => onUpdate({ landmark: event.target.value })}
          placeholder="Near temple, opposite park"
        />
      </Field>
      <Field label="Latitude (optional)">
        <Input
          type="number"
          step="any"
          value={stop.latitude ?? ""}
          disabled={disabled}
          onChange={(event) =>
            onUpdate({ latitude: event.target.value === "" ? null : Number(event.target.value) })
          }
          placeholder="12.971600"
        />
      </Field>
      <Field label="Longitude (optional)">
        <Input
          type="number"
          step="any"
          value={stop.longitude ?? ""}
          disabled={disabled}
          onChange={(event) =>
            onUpdate({ longitude: event.target.value === "" ? null : Number(event.target.value) })
          }
          placeholder="77.594600"
        />
      </Field>
    </div>
  )
}

export function StopTimeline({
  stops,
  onChange,
  disabled,
  arrivalTimeErrors,
}: {
  stops: RouteStop[]
  onChange: (stops: RouteStop[]) => void
  disabled?: boolean
  arrivalTimeErrors?: Partial<Record<number, string>>
}) {
  const ordered = [...stops].sort((a, b) => a.sequence - b.sequence)

  function resequence(next: RouteStop[]) {
    const sorted = [...next].sort((a, b) => a.sequence - b.sequence)
    onChange(sorted.map((stop, index) => ({ ...stop, sequence: index + 1 })))
  }

  function move(stop: RouteStop, direction: -1 | 1) {
    const index = ordered.findIndex((s) => s.sequence === stop.sequence)
    const swapIndex = index + direction
    if (index < 0 || swapIndex < 0 || swapIndex >= ordered.length) {
      return
    }
    const copy = [...ordered]
    const a = copy[index]!
    const b = copy[swapIndex]!
    copy[index] = { ...b, sequence: a.sequence }
    copy[swapIndex] = { ...a, sequence: b.sequence }
    resequence(copy)
  }

  function remove(stop: RouteStop) {
    resequence(ordered.filter((s) => s.sequence !== stop.sequence))
  }

  return (
    <ol className="flex flex-col gap-0">
      {ordered.map((stop, index) => (
        <li key={stop.sequence} className="flex gap-3">
          <div className="flex w-8 flex-col items-center pt-1">
            <span className="text-muted-foreground text-xs font-medium tabular-nums">
              {String(stop.sequence).padStart(2, "0")}
            </span>
            {index < ordered.length - 1 ? (
              <span className="bg-border mt-1 h-full min-h-6 w-px flex-1" aria-hidden />
            ) : null}
          </div>
          <div className="border-border mb-3 flex flex-1 flex-col gap-2 rounded-lg border p-3">
            <StopFields
              stop={stop}
              arrivalTimeError={arrivalTimeErrors?.[stop.sequence]}
              onUpdate={(next) => {
                resequence(ordered.map((s) => (s.sequence === stop.sequence ? { ...s, ...next } : s)))
              }}
              disabled={disabled}
            />
            <p className="text-muted-foreground text-xs">
              Arrival: <span className="text-foreground font-medium">{formatTime12h(stop.arrivalTime)}</span>
            </p>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={disabled || index === 0}
                onClick={() => move(stop, -1)}
              >
                <IconArrowUp data-icon="inline-start" className="size-4" />
                Up
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={disabled || index === ordered.length - 1}
                onClick={() => move(stop, 1)}
              >
                <IconArrowDown data-icon="inline-start" className="size-4" />
                Down
              </Button>
              <Button type="button" size="sm" variant="ghost" disabled={disabled} onClick={() => remove(stop)}>
                <IconTrash data-icon="inline-start" className="size-4" />
                Remove
              </Button>
            </div>
          </div>
        </li>
      ))}
    </ol>
  )
}

export function AddStopForm({
  onAdd,
  disabled,
  nextSequence,
}: {
  onAdd: (stop: RouteStop) => void
  disabled?: boolean
  nextSequence: number
}) {
  const [stopName, setStopName] = useState("")
  const [arrivalTime, setArrivalTime] = useState("")
  const [landmark, setLandmark] = useState("")

  function addStop() {
    if (!stopName.trim() || !arrivalTime.trim()) {
      return
    }
    onAdd({
      stopName: stopName.trim(),
      arrivalTime,
      landmark: landmark.trim() || null,
      sequence: nextSequence,
    })
    setStopName("")
    setArrivalTime("")
    setLandmark("")
  }

  return (
    <div className="border-border flex flex-col gap-3 rounded-lg border border-dashed p-3">
      <p className="text-sm font-medium">Add stop</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Stop name" required>
          <Input
            value={stopName}
            disabled={disabled}
            onChange={(e) => setStopName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault()
                addStop()
              }
            }}
          />
        </Field>
        <Time12Field id="new-stop-time" label="Arrival time" value={arrivalTime} onChange={setArrivalTime} />
        <Field label="Landmark" className="sm:col-span-2">
          <Input value={landmark} disabled={disabled} onChange={(e) => setLandmark(e.target.value)} />
        </Field>
      </div>
      <div>
        <Button type="button" size="sm" disabled={disabled} onClick={addStop}>
          <IconPencil data-icon="inline-start" className="size-4" />
          Add to route
        </Button>
      </div>
    </div>
  )
}