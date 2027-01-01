import { ActivityIndicator, ScrollView, Text, View } from "react-native"

import { DriverTrackingStatusCard } from "@/components/driver/driver-tracking-status-card"
import { DriverVehicleCard } from "@/components/driver/driver-vehicle-card"
import { PortalRefreshControl } from "@/components/ui/portal-refresh-control"
import { TransportLiveTrackingTimeline } from "@/components/transport/transport-live-tracking-timeline"
import { TransportTrackingEmptyState } from "@/components/transport/transport-tracking-empty-state"
import {
  canStartJourneyTrip,
  gpsTrackingErrorForJourney,
  journeyActiveTrip,
  otherJourneyTripHint,
} from "@/lib/driver-journey-trip-ui"
import { transportTripShowsFamilyTracking } from "@/lib/transport-tracking-copy"
import { PRIMARY_COLOR } from "@/lib/theme-colors"
import type {
  DriverActiveTrip,
  DriverAssignment,
  DriverCompletedTripToday,
  DriverTrackingDetail,
  TransportScheduleType,
} from "@/services/driver/types"

type GpsSnapshot = {
  permission: import("expo-location").PermissionStatus | "unknown"
  servicesEnabled: boolean | null
  coords: { latitude: number; longitude: number } | null
  trackingActive: boolean
  trackingError: string | null
}

export function DriverTrackingJourneyPage({
  pageScheduleType,
  assignment,
  driverName,
  activeTrip,
  trackingDetail,
  trackingLoading,
  gps,
  completedTrip,
  tripActionPending,
  refreshing,
  onRefresh,
  contentPaddingBottom,
  onStartTrip,
  onEndTrip,
}: {
  pageScheduleType: TransportScheduleType
  assignment: DriverAssignment
  driverName: string | null
  activeTrip: DriverActiveTrip | null
  trackingDetail: DriverTrackingDetail | null
  trackingLoading: boolean
  gps: GpsSnapshot
  completedTrip?: DriverCompletedTripToday | null
  tripActionPending: boolean
  refreshing: boolean
  onRefresh: () => void
  contentPaddingBottom: number
  onStartTrip: () => void
  onEndTrip: () => void
}) {
  const schedule = assignment.schedules.find((s) => s.scheduleType === pageScheduleType)
  const journeyTrip = journeyActiveTrip(activeTrip, pageScheduleType)
  const trackingForJourney = journeyTrip ? trackingDetail : null
  const tripStatus =
    trackingForJourney?.trip.status ??
    (journeyTrip ? journeyTrip.status : completedTrip?.endedAt ? "completed" : null)

  const reached = new Set(["arrived", "departed", "manual"])
  const completedStops = trackingForJourney
    ? trackingForJourney.trip.stopEvents.filter((e) => reached.has(e.eventType)).length
    : 0

  return (
    <ScrollView
      className="flex-1"
      contentContainerStyle={{
        paddingBottom: contentPaddingBottom,
        paddingHorizontal: 16,
        gap: 16,
        paddingTop: 8,
      }}
      refreshControl={<PortalRefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
    >
      <View className="rounded-2xl border border-border bg-card p-3">
        <Text className="text-sm text-muted-foreground">
          Trip status · {tripStatus ? tripStatus.replace(/_/g, " ") : "Not started"}
          {schedule ? ` · ${schedule.stops.length} stops` : ""}
          {trackingForJourney ? ` · ${completedStops} stop events` : ""}
        </Text>
      </View>

      <DriverVehicleCard assignment={assignment} driverName={driverName} />

      {trackingLoading && !trackingForJourney ? (
        <ActivityIndicator color={PRIMARY_COLOR} />
      ) : transportTripShowsFamilyTracking(tripStatus) && trackingForJourney ? (
        <TransportLiveTrackingTimeline
          vehicleType={trackingForJourney.trip.vehicleType}
          scheduleType={pageScheduleType}
          stops={trackingForJourney.stops}
          stopEvents={trackingForJourney.trip.stopEvents}
          lastGpsAt={trackingForJourney.trip.lastGpsAt}
          latestLocation={trackingForJourney.trip.latestLocation}
          tripStatus={tripStatus}
          pickupStop={null}
          dropStop={null}
        />
      ) : schedule && schedule.stops.length > 0 ? (
        <View className="gap-3">
          <TransportTrackingEmptyState scheduleType={pageScheduleType} />
          <TransportLiveTrackingTimeline
            vehicleType={assignment.vehicle.vehicleType}
            scheduleType={pageScheduleType}
            stops={schedule.stops}
            stopEvents={[]}
            lastGpsAt={null}
            latestLocation={null}
            tripStatus={null}
            pickupStop={null}
            dropStop={null}
          />
        </View>
      ) : (
        <Text className="text-sm text-muted-foreground">This journey is not configured on your route.</Text>
      )}

      <DriverTrackingStatusCard
        activeTrip={journeyTrip}
        completedTrip={completedTrip}
        gpsPermissionGranted={gps.permission === "granted"}
        gpsServicesEnabled={gps.servicesEnabled}
        coords={gps.coords}
        trackingActive={gps.trackingActive && journeyTrip != null}
        trackingError={gpsTrackingErrorForJourney({
          globalActiveTrip: activeTrip,
          scheduleType: pageScheduleType,
          trackingActive: gps.trackingActive,
          trackingError: gps.trackingError,
        })}
        otherJourneyHint={otherJourneyTripHint(activeTrip, pageScheduleType)}
        onStartTrip={onStartTrip}
        onEndTrip={onEndTrip}
        pending={tripActionPending}
        canStart={canStartJourneyTrip({
          assignment,
          scheduleType: pageScheduleType,
          globalActiveTrip: activeTrip,
          completedTrip,
        })}
        scheduleType={pageScheduleType}
      />
    </ScrollView>
  )
}