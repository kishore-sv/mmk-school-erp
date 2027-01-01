import type { TransportVehicleType } from "./transport-types"

export const vehicleTypeLabel: Record<string, string> = {
  bus: "Bus",
  mini_bus: "Mini bus",
  van: "Van",
  other: "Other",
}

export function transportVehicleIllustrationSrc(vehicleType: string | null | undefined): string {
  switch (vehicleType as TransportVehicleType | undefined) {
    case "mini_bus":
      return "/illustrations/mini-bus.svg"
    case "van":
      return "/illustrations/van.svg"
    case "bus":
    case "other":
    default:
      return "/illustrations/bus.svg"
  }
}

export const transportRoadIllustrationSrc = "/illustrations/road.svg"

export const transportBusNotStartedIllustrationSrc = "/illustrations/bus-not-started.svg"