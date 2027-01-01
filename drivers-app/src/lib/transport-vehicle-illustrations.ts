import type { ImageSource } from "expo-image"

export const TRANSPORT_VEHICLE_ILLUSTRATIONS = {
  bus: require("../../assets/illustrations/bus.svg"),
  mini_bus: require("../../assets/illustrations/mini-bus.svg"),
  van: require("../../assets/illustrations/van.svg"),
  other: require("../../assets/illustrations/bus.svg"),
  road: require("../../assets/illustrations/road.svg"),
  busNotStarted: require("../../assets/illustrations/bus-not-started.svg"),
} as const satisfies Record<string, ImageSource>

export function transportVehicleIllustrationSource(vehicleType: string | null | undefined): ImageSource {
  const key = vehicleType as keyof typeof TRANSPORT_VEHICLE_ILLUSTRATIONS
  if (key && key in TRANSPORT_VEHICLE_ILLUSTRATIONS && key !== "road") {
    return TRANSPORT_VEHICLE_ILLUSTRATIONS[key]
  }
  return TRANSPORT_VEHICLE_ILLUSTRATIONS.bus
}

export const vehicleTypeLabel: Record<string, string> = {
  bus: "Bus",
  mini_bus: "Mini bus",
  van: "Van",
  other: "Other",
}