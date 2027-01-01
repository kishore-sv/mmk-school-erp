import { IconPhone } from "@tabler/icons-react"
import { cn } from "cn"

import { buttonVariants } from "@/components/ui/button"
import { formatScheduleDifference, type TrackingModel } from "@/features/transport/transport-tracking-model"
import { transportVehicleIllustrationSrc } from "@/features/transport/transport-vehicle-illustrations"
import { formatTime12h } from "@/lib/time"

export function TrackingNextStopCard({ model }: { model: TrackingModel }) {
  const { next, stops } = model

  if (!next) {
    return (
      <section className="bg-primary text-primary-foreground rounded-xl p-5">
        <p className="text-xs font-semibold tracking-wide uppercase opacity-80">Next stop</p>
        <p className="mt-1 text-xl font-semibold">No more stops</p>
        <p className="mt-1 text-sm opacity-80">The bus has passed the last stop on this route.</p>
      </section>
    )
  }

  const { stop, estimate, overdue, position } = next
  return (
    <section className="bg-primary text-primary-foreground rounded-xl p-5">
      <p className="text-xs font-semibold tracking-wide uppercase opacity-80">Next stop</p>
      <p className="mt-1 text-2xl font-semibold wrap-break-word">{stop.stopName}</p>
      <p className="mt-1 text-sm opacity-80">
        Stop {position} of {stops.length}
      </p>
      <p className="mt-4 text-xs opacity-80">{estimate ? "Expected arrival (estimate)" : "Scheduled arrival"}</p>
      <p className="text-3xl font-bold tabular-nums">{formatTime12h(estimate?.time ?? stop.arrivalTime)}</p>
      {estimate ? (
        <p className="mt-1 text-sm opacity-90">
          {formatScheduleDifference(estimate.delayMinutes)}, based on arrival at {estimate.fromStopName}
        </p>
      ) : overdue ? (
        <p className="mt-1 text-sm opacity-90">This time has passed. The bus has not reached the stop yet.</p>
      ) : null}
    </section>
  )
}

export function TrackingBusDriverCard({
  vehicleType,
  vehicleTypeName,
  registrationNumber,
  routeName,
  driverName,
  driverMobile,
}: {
  vehicleType: string | null
  vehicleTypeName: string
  registrationNumber: string | null
  routeName: string | null
  driverName: string | null
  driverMobile: string | null
}) {
  const tel = driverMobile?.replace(/[^\d+]/g, "")
  return (
    <section className="bg-card flex items-center gap-3 rounded-xl border p-4 @2xl:flex-col @2xl:items-stretch @2xl:p-5">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={transportVehicleIllustrationSrc(vehicleType)}
        alt=""
        aria-hidden
        className="h-14 w-8 shrink-0 object-contain @2xl:hidden"
      />
      <div className="min-w-0 flex-1">
        <p className="text-muted-foreground hidden text-xs font-semibold @2xl:block">{vehicleTypeName} &amp; driver</p>
        <p className="truncate text-base font-semibold @2xl:mt-1 @2xl:text-lg">{driverName ?? "Driver not assigned"}</p>
        <p className="text-muted-foreground text-sm">
          {[registrationNumber ?? "Vehicle not assigned", routeName].filter(Boolean).join(" · ")}
        </p>
      </div>
      {tel ? (
        <a
          href={`tel:${tel}`}
          aria-label={`Call driver ${driverName ?? ""}`.trim()}
          className={cn(buttonVariants(), "size-11 shrink-0 rounded-full @2xl:h-10 @2xl:w-full @2xl:rounded-lg")}
        >
          <IconPhone aria-hidden />
          <span className="hidden @2xl:inline">Call driver</span>
        </a>
      ) : (
        <p className="text-muted-foreground max-w-24 text-right text-xs @2xl:max-w-none @2xl:text-left">
          No driver phone on record
        </p>
      )}
    </section>
  )
}

export function TrackingProgressCard({ model }: { model: TrackingModel }) {
  const total = model.stops.length
  const percent = total === 0 ? 0 : Math.round((model.reachedCount / total) * 100)
  return (
    <section className="bg-card rounded-xl border p-5">
      <p className="text-muted-foreground text-xs font-semibold">Trip progress</p>
      <p className="mt-1 text-lg font-semibold">
        {model.reachedCount} of {total} stops done
      </p>
      <div
        role="progressbar"
        aria-label="Trip progress"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
        className="bg-muted mt-3 h-2 overflow-hidden rounded-full"
      >
        <div className="bg-primary h-full rounded-full transition-[width]" style={{ width: `${percent}%` }} />
      </div>
    </section>
  )
}
