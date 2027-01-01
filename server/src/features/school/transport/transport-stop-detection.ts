import { and, eq } from "drizzle-orm"

import { getDb } from "../../../db"
import { transportRouteStops, transportTripStopEvents } from "../../../db/schema"
import { haversineMeters } from "./transport-gps.validation"
import { transportRedis } from "./transport-redis"
import { transportTripStateKey } from "./transport-redis-keys"

type StopRow = typeof transportRouteStops.$inferSelect

export async function detectStopProgress(args: {
  schoolId: string
  tripId: string
  scheduleStops: StopRow[]
  latitude: number
  longitude: number
  radiusMeters: number
  recordedAt: Date
}) {
  const ordered = [...args.scheduleStops].sort((a, b) => a.sequence - b.sequence)
  let nearestIndex: number | null = null
  let nearestDistance = Number.POSITIVE_INFINITY

  for (let i = 0; i < ordered.length; i += 1) {
    const stop = ordered[i]!
    if (stop.latitude == null || stop.longitude == null) {
      continue
    }
    const distance = haversineMeters(args.latitude, args.longitude, stop.latitude, stop.longitude)
    if (distance < nearestDistance) {
      nearestDistance = distance
      nearestIndex = i
    }
  }

  if (nearestIndex == null || nearestDistance > args.radiusMeters) {
    return
  }

  const stop = ordered[nearestIndex]!
  const db = getDb()
  const [existing] = await db
    .select({ id: transportTripStopEvents.id })
    .from(transportTripStopEvents)
    .where(
      and(
        eq(transportTripStopEvents.tripId, args.tripId),
        eq(transportTripStopEvents.stopId, stop.id),
        eq(transportTripStopEvents.eventType, "arrived"),
      ),
    )
    .limit(1)

  if (!existing) {
    await db.insert(transportTripStopEvents).values({
      schoolId: args.schoolId,
      tripId: args.tripId,
      stopId: stop.id,
      eventType: "arrived",
      recordedAt: args.recordedAt,
      latitude: args.latitude,
      longitude: args.longitude,
    })
  }

  const redis = transportRedis()
  await redis.set(
    transportTripStateKey(args.tripId),
    JSON.stringify({
      currentStopId: stop.id,
      currentStopIndex: nearestIndex,
      updatedAt: args.recordedAt.toISOString(),
    }),
  )
}