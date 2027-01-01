import { Text, View } from "react-native"
import { Ionicons } from "@expo/vector-icons"

import { PrimaryButton } from "@/components/ui/primary-button"
import { DestructiveButton } from "@/components/ui/destructive-button"
import type {
  DriverActiveTrip,
  DriverCompletedTripToday,
  TransportScheduleType,
} from "@/services/driver/types"
import { formatDisplayDateTime } from "@/lib/format-display-date"
import { journeyScheduleLabel } from "@/lib/transport-tracking-copy"

function tripDuration(startedAt: string | null) {
  if (!startedAt) {
    return null
  }
  const start = new Date(startedAt).getTime()
  const mins = Math.max(0, Math.floor((Date.now() - start) / 60_000))
  const h = Math.floor(mins / 60)
  const m = mins % 60
  if (h > 0) {
    return `${h}h ${m}m`
  }
  return `${m}m`
}

export function DriverTrackingStatusCard({
  activeTrip,
  completedTrip,
  gpsPermissionGranted,
  gpsServicesEnabled,
  coords,
  trackingActive,
  trackingError,
  otherJourneyHint,
  onStartTrip,
  onEndTrip,
  pending,
  canStart,
  scheduleType,
}: {
  activeTrip: DriverActiveTrip | null
  completedTrip?: DriverCompletedTripToday | null
  gpsPermissionGranted: boolean
  gpsServicesEnabled: boolean | null
  coords: { latitude: number; longitude: number } | null
  trackingActive: boolean
  trackingError: string | null
  otherJourneyHint?: string | null
  onStartTrip: () => void
  onEndTrip: () => void
  pending: boolean
  canStart: boolean
  scheduleType: TransportScheduleType
}) {
  const tripCompletedToday = Boolean(completedTrip?.endedAt)

  const tripLive =
    !tripCompletedToday &&
    activeTrip != null &&
    (activeTrip.status === "active" || activeTrip.status === "paused") &&
    trackingActive

  const tripInProgressNoGps =
    !tripCompletedToday &&
    activeTrip != null &&
    (activeTrip.status === "active" || activeTrip.status === "paused") &&
    !trackingActive

  const coordText = coords
    ? `${coords.latitude.toFixed(6)}, ${coords.longitude.toFixed(6)}`
    : "Location unavailable"

  if (tripCompletedToday) {
    return (
      <View className="gap-3 rounded-2xl border border-border bg-card p-4">
        <View className="flex-row items-start gap-3">
          <View className="h-11 w-11 items-center justify-center rounded-full bg-muted">
            <Ionicons name="checkmark-circle" size={22} color="#16a34a" />
          </View>
          <View className="min-w-0 flex-1 gap-1">
            <Text className="text-base font-semibold text-foreground">Trip completed</Text>
            <Text className="text-sm text-muted-foreground">
              {journeyScheduleLabel(scheduleType)} for today is finished.
            </Text>
            {completedTrip?.startedAt ? (
              <Text className="text-sm text-muted-foreground">
                Started · {formatDisplayDateTime(completedTrip.startedAt)}
              </Text>
            ) : null}
            {completedTrip?.endedAt ? (
              <Text className="text-sm text-muted-foreground">
                Ended · {formatDisplayDateTime(completedTrip.endedAt)}
              </Text>
            ) : null}
          </View>
        </View>
      </View>
    )
  }

  return (
    <View className="gap-3 rounded-2xl border border-border bg-card p-4">
      <View className="flex-row items-start gap-3">
        <View className="h-11 w-11 items-center justify-center rounded-full bg-muted">
          <Ionicons
            name={tripLive ? "navigate" : "navigate-outline"}
            size={22}
            color={tripLive ? "#16a34a" : "#737373"}
          />
        </View>
        <View className="min-w-0 flex-1 gap-1">
          <Text className="text-base font-semibold text-foreground">
            {tripLive
              ? "Live tracking is active"
              : tripInProgressNoGps
                ? "Trip in progress"
                : "Live tracking is off"}
          </Text>
          <Text className="text-sm text-muted-foreground">
            {!gpsPermissionGranted
              ? "Location permission denied"
              : gpsServicesEnabled === false
                ? "GPS is turned off on this device"
                : tripLive
                  ? `Journey · ${journeyScheduleLabel(activeTrip!.scheduleType)}`
                  : tripInProgressNoGps
                    ? "GPS is not streaming yet"
                    : "Start a trip to share live location"}
          </Text>
          {tripLive && activeTrip?.startedAt ? (
            <Text className="text-sm text-muted-foreground">Duration · {tripDuration(activeTrip.startedAt)}</Text>
          ) : null}
          {activeTrip?.lastGpsAt ? (
            <Text className="text-xs text-muted-foreground">
              Last server GPS · {formatDisplayDateTime(activeTrip.lastGpsAt)}
            </Text>
          ) : null}
          <Text className="text-xs text-muted-foreground">Phone GPS · {coordText}</Text>
          {trackingError ? <Text className="text-sm text-destructive">{trackingError}</Text> : null}
          {otherJourneyHint ? (
            <Text className="text-sm text-muted-foreground">{otherJourneyHint}</Text>
          ) : null}
        </View>
      </View>
      {tripLive || tripInProgressNoGps ? (
        <DestructiveButton label="End trip" onPress={onEndTrip} loading={pending} disabled={pending} />
      ) : (
        <PrimaryButton
          label="Start trip"
          onPress={onStartTrip}
          loading={pending}
          disabled={pending || !canStart}
        />
      )}
      {!tripLive && !tripInProgressNoGps && !activeTrip ? (
        <Text className="text-center text-xs text-muted-foreground">
          Starts {journeyScheduleLabel(scheduleType).toLowerCase()}
        </Text>
      ) : null}
    </View>
  )
}