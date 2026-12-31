export type TransportVehicleType = "bus" | "mini_bus" | "van" | "other"

export type RouteTimelineStop = {
  sequence: number
  stopName: string
  arrivalTime: string
  arrivalTimeDisplay: string
  landmark: string | null
}

export type AssignedStopRef = {
  stopName: string
  arrivalTime: string
  arrivalTimeDisplay: string
} | null