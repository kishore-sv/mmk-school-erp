import { cn } from "cn"

import {
  formatScheduleDifference,
  type TrackingModel,
  type TrackingTimelineStop,
} from "@/features/transport/transport-tracking-model"
import {
  transportRoadIllustrationSrc,
  transportVehicleIllustrationSrc,
} from "@/features/transport/transport-vehicle-illustrations"
import { formatTime12h } from "@/lib/time"

const markerClassNames: Record<TrackingTimelineStop["status"], string> = {
  reached: "border-emerald-600",
  next: "border-primary ring-4 ring-primary/25",
  upcoming: "border-muted-foreground/50",
  unrecorded: "border-dashed border-muted-foreground",
  skipped: "border-amber-500",
}

function statusBadge(stop: TrackingTimelineStop, model: TrackingModel): { label: string; className: string } {
  if (stop.status === "reached") {
    const delay = stop.delayMinutes
    if (delay == null) {
      return { label: "Reached", className: "bg-emerald-600/10 text-emerald-800" }
    }
    return {
      label: formatScheduleDifference(delay),
      className:
        delay > 0
          ? "bg-destructive/10 text-destructive"
          : delay < 0
            ? "bg-sky-500/10 text-sky-800"
            : "bg-emerald-600/10 text-emerald-800",
    }
  }
  if (stop.status === "next") {
    const estimate = model.next?.estimate
    return {
      label: estimate ? `Est. ${formatScheduleDifference(estimate.delayMinutes)}` : "Next stop",
      className: "bg-primary/10 text-primary",
    }
  }
  if (stop.status === "skipped") {
    return { label: "Skipped", className: "bg-amber-500/15 text-amber-800" }
  }
  return {
    label: stop.status === "unrecorded" ? "Not recorded" : "Not arrived",
    className: "bg-muted text-muted-foreground",
  }
}

/**
 * Vertical road timeline. Every row is the same height, so the vehicle can be placed by its fractional stop index.
 * Narrow containers run bottom-to-top (bus drives up); wide ones run top-to-bottom.
 */
export function TransportLiveTimeline({
  model,
  vehicleType,
  studentStopId,
  studentStopLabel,
}: {
  model: TrackingModel
  vehicleType: string | null | undefined
  studentStopId: string | null
  studentStopLabel: string
}) {
  const vehiclePosition =
    model.vehicleIndex == null ? null : `${((model.vehicleIndex + 0.5) / model.stops.length) * 100}%`

  return (
    <div className="relative [--lane:4.75rem] [--row:7rem] [--time:5.5rem] @2xl:[--lane:7rem] @2xl:[--row:9rem] @2xl:[--time:8rem]">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-y-0 left-[calc(var(--time)+0.5rem)] z-10 w-(--lane)"
      >
        {/* One stretched road graphic for the full timeline height (not a short repeating tile). */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={transportRoadIllustrationSrc}
          alt=""
          className="absolute top-[calc(var(--row)/2)] left-1/2 h-[calc(100%-var(--row))] w-10 -translate-x-1/2 object-fill @2xl:w-12"
        />
      </div>

      <ol className="flex flex-col-reverse @2xl:flex-col">
        {model.stops.map((stop) => {
          const badge = statusBadge(stop, model)
          const pending = stop.status === "upcoming" || stop.status === "unrecorded"
          return (
            <li
              key={stop.id}
              aria-current={stop.status === "next" ? "step" : undefined}
              className={cn(
                "grid h-(--row) grid-cols-[var(--time)_var(--lane)_minmax(0,1fr)] items-center rounded-xl px-2",
                stop.status === "next" && "bg-primary/5",
              )}
            >
              <div className={cn("flex flex-col items-start gap-1", pending && "text-muted-foreground")}>
                <span className="text-sm font-semibold whitespace-nowrap tabular-nums @2xl:text-base">
                  {formatTime12h(stop.arrivalTime)}
                </span>
                <span
                  className={cn(
                    "rounded-full px-2 py-0.5 text-[10px] leading-tight font-semibold uppercase @2xl:px-2.5",
                    badge.className,
                  )}
                >
                  {badge.label}
                </span>
              </div>
              <div className="flex justify-center">
                <span
                  aria-hidden
                  className={cn(
                    "bg-card relative z-20 size-5 rounded-full border-4 @2xl:size-6",
                    markerClassNames[stop.status],
                  )}
                />
              </div>
              <div className={cn("min-w-0 pl-2 @2xl:pl-4", pending && "text-muted-foreground")}>
                <p className="line-clamp-2 text-sm leading-snug font-semibold @2xl:text-base">{stop.stopName}</p>
                <p className="text-muted-foreground mt-0.5 flex flex-wrap items-center gap-x-2 text-xs @2xl:text-sm">
                  Stop {stop.sequence}
                  {stop.id === studentStopId ? (
                    <span className="text-primary font-semibold">{studentStopLabel}</span>
                  ) : null}
                </p>
              </div>
            </li>
          )
        })}
      </ol>

      {vehiclePosition ? (
        <div
          aria-hidden
          className="pointer-events-none absolute inset-y-0 left-[calc(var(--time)+0.5rem)] z-30 w-(--lane)"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={transportVehicleIllustrationSrc(vehicleType)}
            alt=""
            style={{ "--vehicle": vehiclePosition } as React.CSSProperties}
            className="absolute bottom-(--vehicle) left-1/2 h-auto w-6 -translate-x-1/2 translate-y-1/2 drop-shadow-md transition-[top,bottom] duration-1000 @2xl:top-(--vehicle) @2xl:bottom-auto @2xl:w-8 @2xl:-translate-y-1/2 @2xl:rotate-180"
          />
        </div>
      ) : null}
    </div>
  )
}
