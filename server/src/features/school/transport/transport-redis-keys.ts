export function transportVehicleLocationKey(vehicleId: string): string {
  return `mmk:transport:vehicle:${vehicleId}:location`
}

export function transportTripStateKey(tripId: string): string {
  return `mmk:transport:trip:${tripId}:state`
}

export const TRANSPORT_LOCATION_TTL_SECONDS = 60 * 60 * 6