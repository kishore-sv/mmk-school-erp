import { useCallback, useEffect, useRef, useState } from "react"
import type { BottomSheetModal } from "@gorhom/bottom-sheet"
import { ActivityIndicator, Pressable, ScrollView, Text, View } from "react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"
import { Ionicons } from "@expo/vector-icons"

import { DriverTripDetailSheet } from "@/components/driver/driver-trip-detail-sheet"
import { DriverTripJourneyBadge } from "@/components/driver/driver-trip-journey-badge"
import { PortalRefreshControl } from "@/components/ui/portal-refresh-control"
import { groupDriverTripsByDate, driverTripStatusLabel, driverTripStatusTone } from "@/lib/driver-trip-display"
import {
  formatDisplayDateLong,
  formatDisplayTime,
  formatTripDurationMinutes,
} from "@/lib/format-display-date"
import { PRIMARY_COLOR } from "@/lib/theme-colors"
import { useDriverDashboard } from "@/hooks/use-driver-dashboard"
import { toApiFailure } from "@/services/api/api-error"
import { fetchDriverTripTracking, fetchDriverTrips } from "@/services/driver/driver-api"
import type { DriverTrackingDetail, DriverTripSummary } from "@/services/driver/types"

const STATUS_BADGE_BG: Record<ReturnType<typeof driverTripStatusTone>, string> = {
  success: "bg-emerald-100",
  primary: "bg-primary/15",
  warning: "bg-amber-100",
  muted: "bg-muted",
  destructive: "bg-destructive/15",
}

const STATUS_BADGE_TEXT: Record<ReturnType<typeof driverTripStatusTone>, string> = {
  success: "text-emerald-800",
  primary: "text-primary",
  warning: "text-amber-900",
  muted: "text-muted-foreground",
  destructive: "text-destructive",
}

function TripListRow({ trip, onPress }: { trip: DriverTripSummary; onPress: () => void }) {
  const tone = driverTripStatusTone(trip.status)
  const duration = formatTripDurationMinutes(trip.startedAt, trip.endedAt)
  const timeLine = [
    trip.startedAt ? `Start ${formatDisplayTime(trip.startedAt)}` : null,
    trip.endedAt ? `End ${formatDisplayTime(trip.endedAt)}` : null,
  ]
    .filter(Boolean)
    .join(" · ")

  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      className="flex-row items-center gap-3 rounded-xl border border-border bg-card p-3 active:opacity-90"
    >
      <View className="min-w-0 flex-1 gap-1.5">
        <View className="flex-row flex-wrap items-center gap-2">
          <DriverTripJourneyBadge scheduleType={trip.scheduleType} compact />
          <View className={`rounded-full px-2 py-0.5 ${STATUS_BADGE_BG[tone]}`}>
            <Text className={`text-xs font-medium ${STATUS_BADGE_TEXT[tone]}`}>
              {driverTripStatusLabel(trip.status)}
            </Text>
          </View>
        </View>
        <Text className="text-base font-medium text-foreground" numberOfLines={1}>
          {trip.routeName}
        </Text>
        <Text className="text-sm text-muted-foreground">
          {trip.vehicleRegistration}
          {duration ? ` · ${duration}` : ""}
        </Text>
        <Text className="text-sm text-muted-foreground">{timeLine || "No start time recorded"}</Text>
      </View>
      <Ionicons name="chevron-forward" size={20} color="#a3a3a3" />
    </Pressable>
  )
}

export default function DriverMyTripsScreen() {
  const insets = useSafeAreaInsets()
  const { boot } = useDriverDashboard()
  const [trips, setTrips] = useState<DriverTripSummary[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [refreshing, setRefreshing] = useState(false)
  const [selectedTrip, setSelectedTrip] = useState<DriverTripSummary | null>(null)
  const [detail, setDetail] = useState<DriverTrackingDetail | null>(null)
  const [detailLoading, setDetailLoading] = useState(false)
  const [detailError, setDetailError] = useState<string | null>(null)
  const tripDetailSheetRef = useRef<BottomSheetModal>(null)

  const loadTrips = useCallback(async (silent?: boolean) => {
    if (!silent) {
      setLoading(true)
    }
    setError(null)
    try {
      const result = await fetchDriverTrips(30)
      setTrips(result.trips)
    } catch (caught) {
      setError(toApiFailure(caught).message)
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }, [])

  useEffect(() => {
    if (boot === "ready") {
      void loadTrips()
    }
  }, [boot, loadTrips])

  const clearTripDetail = useCallback(() => {
    setSelectedTrip(null)
    setDetail(null)
    setDetailError(null)
    setDetailLoading(false)
  }, [])

  const openTrip = useCallback(async (trip: DriverTripSummary) => {
    setSelectedTrip(trip)
    setDetail(null)
    setDetailError(null)
    setDetailLoading(true)
    tripDetailSheetRef.current?.present()
    try {
      const tracking = await fetchDriverTripTracking(trip.id)
      setDetail(tracking)
    } catch (caught) {
      setDetailError(toApiFailure(caught).message)
    } finally {
      setDetailLoading(false)
    }
  }, [])

  const grouped = groupDriverTripsByDate(trips)

  return (
    <View className="flex-1 bg-background">
      <ScrollView
        contentContainerStyle={{
          paddingTop: insets.top + 12,
          paddingBottom: insets.bottom + 24,
          paddingHorizontal: 16,
          gap: 16,
          flexGrow: 1,
        }}
        refreshControl={
          <PortalRefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true)
              void loadTrips(true)
            }}
          />
        }
      >
        <Text className="text-xl font-semibold text-foreground">My trips</Text>
        <Text className="text-sm text-muted-foreground">Last 30 days · tap a trip for full details</Text>

        {loading ? (
          <View className="items-center py-16">
            <ActivityIndicator color={PRIMARY_COLOR} />
          </View>
        ) : error ? (
          <View className="items-center gap-3 py-12">
            <Ionicons name="cloud-offline-outline" size={36} color="#94a3b8" />
            <Text className="text-center text-sm text-muted-foreground">{error}</Text>
          </View>
        ) : grouped.length === 0 ? (
          <View className="items-center gap-2 py-16">
            <Ionicons name="calendar-outline" size={40} color="#94a3b8" />
            <Text className="text-center text-base font-medium text-foreground">No trips yet</Text>
            <Text className="text-center text-sm text-muted-foreground">
              Completed and in-progress journeys will appear here.
            </Text>
          </View>
        ) : (
          grouped.map(({ tripDate, trips: dayTrips }) => (
            <View key={tripDate} className="gap-3">
              <Text className="text-sm font-semibold text-foreground">{formatDisplayDateLong(tripDate)}</Text>
              {dayTrips.map((trip) => (
                <TripListRow key={trip.id} trip={trip} onPress={() => void openTrip(trip)} />
              ))}
            </View>
          ))
        )}
      </ScrollView>

      <DriverTripDetailSheet
        sheetRef={tripDetailSheetRef}
        trip={selectedTrip}
        detail={detail}
        detailLoading={detailLoading}
        detailError={detailError}
        onDismiss={clearTripDetail}
      />
    </View>
  )
}