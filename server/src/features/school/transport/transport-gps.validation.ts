import { ApiError } from "../../platform/errors"

export type ValidatedGps = {
  latitude: number
  longitude: number
  accuracyMeters: number | null
  speedMps: number | null
  headingDegrees: number | null
  recordedAt: Date
  lowAccuracy: boolean
}

const MAX_ACCURACY_M = 200
const MAX_SPEED_MPS = 45

export function haversineMeters(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const r = 6_371_000
  const toRad = (d: number) => (d * Math.PI) / 180
  const dLat = toRad(lat2 - lat1)
  const dLon = toRad(lon2 - lon1)
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2
  return 2 * r * Math.asin(Math.sqrt(a))
}

export function validateGpsPayload(input: {
  latitude: number
  longitude: number
  accuracyMeters?: number | null
  speedMps?: number | null
  headingDegrees?: number | null
  recordedAt: string
}): ValidatedGps | null {
  const lat = Number(input.latitude)
  const lng = Number(input.longitude)
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
    return null
  }
  const recordedAt = new Date(input.recordedAt)
  if (Number.isNaN(recordedAt.getTime())) {
    return null
  }
  const ageMs = Date.now() - recordedAt.getTime()
  if (ageMs > 10 * 60 * 1000 || ageMs < -60_000) {
    return null
  }
  const accuracyMeters =
    input.accuracyMeters == null || !Number.isFinite(input.accuracyMeters) ? null : Number(input.accuracyMeters)
  const speedRaw = input.speedMps == null || !Number.isFinite(input.speedMps) ? null : Number(input.speedMps)
  const speedMps = speedRaw != null && speedRaw >= 0 ? speedRaw : null
  if (speedMps != null && speedMps > MAX_SPEED_MPS) {
    return null
  }
  const headingRaw =
    input.headingDegrees == null || !Number.isFinite(input.headingDegrees) ? null : Number(input.headingDegrees)
  const headingDegrees = headingRaw != null && headingRaw >= 0 ? headingRaw : null
  const lowAccuracy = accuracyMeters != null && accuracyMeters > MAX_ACCURACY_M
  return {
    latitude: lat,
    longitude: lng,
    accuracyMeters,
    speedMps,
    headingDegrees,
    recordedAt,
    lowAccuracy,
  }
}

export function assertValidGps(input: Parameters<typeof validateGpsPayload>[0]): ValidatedGps {
  const validated = validateGpsPayload(input)
  if (!validated) {
    throw new ApiError(400, "INVALID_GPS", "The location update was rejected.")
  }
  return validated
}