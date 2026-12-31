import { IconPhone } from "@tabler/icons-react"

import {
  transportVehicleIllustrationSrc,
  vehicleTypeLabel,
} from "@/features/transport/transport-vehicle-illustrations"
import type { PortalTransportAssignmentResponse } from "@/features/portal-types"

export function TransportVehicleHeader({
  route,
}: {
  route: NonNullable<PortalTransportAssignmentResponse["assignment"]>["route"]
}) {
  const vehicle = route.vehicle
  const vehicleType = vehicle?.vehicleType ?? "bus"
  const driverTel = route.driverMobile?.replace(/[^\d+]/g, "")

  return (
    <div className="overflow-hidden rounded-xl border bg-card">
      <div className="flex flex-col sm:flex-row">
        <div className="flex flex-1 flex-col gap-2 p-5">
          <p className="text-muted-foreground text-xs font-semibold uppercase tracking-wide">Vehicle</p>
          <p className="text-xl font-semibold">{vehicle?.registrationNumber ?? "Not assigned"}</p>
          {vehicle?.vehicleName ? <p className="text-base">{vehicle.vehicleName}</p> : null}
          <p className="text-muted-foreground text-sm">
            {vehicleTypeLabel[vehicleType] ?? vehicleType}
            {route.routeCode ? ` · ${route.routeCode}` : ""}
          </p>
          <div className="border-border mt-2 border-t pt-3">
            <p className="text-muted-foreground text-xs font-semibold uppercase tracking-wide">Driver</p>
            <p className="mt-1 text-base font-medium">{route.driverName ?? "Not provided"}</p>
            {route.driverMobile ? (
              <a
                className="mt-2 inline-flex items-center gap-2 font-medium"
                href={driverTel ? `tel:${driverTel}` : undefined}
              >
                <span className="bg-primary text-primary-foreground inline-flex size-9 items-center justify-center rounded-full">
                  <IconPhone className="size-4" aria-hidden />
                </span>
                {route.driverMobile}
              </a>
            ) : null}
          </div>
        </div>
        <div className="bg-muted/40 flex items-center justify-center p-5 sm:w-36">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={transportVehicleIllustrationSrc(vehicleType)}
            alt=""
            className="h-36 w-auto max-w-[88px] object-contain"
            aria-hidden
          />
        </div>
      </div>
    </div>
  )
}