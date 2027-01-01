import { useCallback, useMemo, type RefObject } from "react"
import { ActivityIndicator, Pressable, Text, View } from "react-native"
import {
  BottomSheetBackdrop,
  BottomSheetModal,
  BottomSheetScrollView,
  type BottomSheetBackdropProps,
} from "@gorhom/bottom-sheet"
import { useSafeAreaInsets } from "react-native-safe-area-context"
import { Ionicons } from "@expo/vector-icons"

import { DriverTripJourneyBadge } from "@/components/driver/driver-trip-journey-badge"
import {
  formatDisplayDate,
  formatDisplayDateLong,
  formatDisplayDateTime,
  formatDisplayTime,
  formatTripDurationMinutes,
} from "@/lib/format-display-date"
import { driverTripStatusLabel } from "@/lib/driver-trip-display"
import { journeyScheduleLabel } from "@/lib/transport-tracking-copy"
import { PRIMARY_COLOR } from "@/lib/theme-colors"
import type { DriverTrackingDetail, DriverTripSummary } from "@/services/driver/types"

function DetailRow({ label, value }: { label: string; value: string | null | undefined }) {
  if (value == null || value === "" || value === "-") {
    return null
  }
  return (
    <View className="gap-1 border-b border-border py-3">
      <Text className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{label}</Text>
      <Text className="text-base text-foreground">{value}</Text>
    </View>
  )
}

function stopEventSummary(detail: DriverTrackingDetail | null): string | null {
  if (!detail) return null
  const reached = new Set(["arrived", "departed", "manual"])
  const count = detail.trip.stopEvents.filter((e) => reached.has(e.eventType)).length
  const total = detail.stops.length
  if (total === 0) return null
  return `${count} of ${total} stops with events`
}

export function DriverTripDetailSheet({
  sheetRef,
  trip,
  detail,
  detailLoading,
  detailError,
  onDismiss,
}: {
  sheetRef: RefObject<BottomSheetModal | null>
  trip: DriverTripSummary | null
  detail: DriverTrackingDetail | null
  detailLoading: boolean
  detailError: string | null
  onDismiss: () => void
}) {
  const insets = useSafeAreaInsets()
  const snapPoints = useMemo(() => ["85%"], [])

  const renderBackdrop = useCallback(
    (props: BottomSheetBackdropProps) => (
      <BottomSheetBackdrop {...props} disappearsOnIndex={-1} appearsOnIndex={0} opacity={0.5} />
    ),
    [],
  )

  const duration =
    trip != null
      ? formatTripDurationMinutes(detail?.trip.startedAt ?? trip.startedAt, detail?.trip.endedAt ?? trip.endedAt)
      : null

  return (
    <BottomSheetModal
      ref={sheetRef}
      index={0}
      snapPoints={snapPoints}
      enableDynamicSizing={false}
      enablePanDownToClose
      backdropComponent={renderBackdrop}
      backgroundStyle={{ backgroundColor: "#ffffff" }}
      handleIndicatorStyle={{ backgroundColor: "rgba(115, 115, 115, 0.4)" }}
      onDismiss={onDismiss}
    >
      {trip ? (
        <>
          <View className="border-b border-border px-4 pb-4">
            <View className="flex-row items-start justify-between gap-3">
              <View className="min-w-0 flex-1">
                <Text className="text-lg font-semibold text-foreground">{journeyScheduleLabel(trip.scheduleType)}</Text>
                <Text className="mt-1 text-sm text-muted-foreground">{formatDisplayDateLong(trip.tripDate)}</Text>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Close"
                onPress={() => sheetRef.current?.dismiss()}
                className="h-9 w-9 shrink-0 items-center justify-center rounded-full bg-muted"
              >
                <Ionicons name="close" size={19} color="#737373" />
              </Pressable>
            </View>
          </View>
          <BottomSheetScrollView
            contentContainerStyle={{
              paddingHorizontal: 16,
              paddingTop: 16,
              paddingBottom: Math.max(insets.bottom, 20) + 16,
              gap: 12,
            }}
          >
            <View className="flex-row flex-wrap items-center gap-2">
              <DriverTripJourneyBadge scheduleType={trip.scheduleType} />
              <View className="rounded-full bg-muted px-2 py-0.5">
                <Text className="text-xs font-medium text-muted-foreground">
                  {driverTripStatusLabel(detail?.trip.status ?? trip.status)}
                </Text>
              </View>
            </View>

            {detailLoading ? (
              <View className="items-center py-8">
                <ActivityIndicator color={PRIMARY_COLOR} />
              </View>
            ) : detailError ? (
              <Text className="text-sm text-destructive">{detailError}</Text>
            ) : (
              <>
                <DetailRow label="Trip date" value={formatDisplayDate(trip.tripDate)} />
                <DetailRow label="Route" value={detail?.trip.routeName ?? trip.routeName} />
                <DetailRow
                  label="Vehicle"
                  value={
                    [trip.vehicleRegistration, trip.vehicleName].filter(Boolean).join(" · ") ||
                    trip.vehicleRegistration
                  }
                />
                <DetailRow
                  label="Started"
                  value={
                    trip.startedAt
                      ? `${formatDisplayDateTime(trip.startedAt)} (${formatDisplayTime(trip.startedAt)})`
                      : "Not started"
                  }
                />
                <DetailRow
                  label="Ended"
                  value={
                    trip.endedAt
                      ? `${formatDisplayDateTime(trip.endedAt)} (${formatDisplayTime(trip.endedAt)})`
                      : trip.status === "active" || trip.status === "paused"
                        ? "Trip still in progress"
                        : "—"
                  }
                />
                <DetailRow label="Duration" value={duration} />
                <DetailRow
                  label="Last GPS update"
                  value={
                    detail?.trip.lastGpsAt
                      ? formatDisplayDateTime(detail.trip.lastGpsAt)
                      : trip.lastGpsAt
                        ? formatDisplayDateTime(trip.lastGpsAt)
                        : null
                  }
                />
                <DetailRow label="Stops" value={stopEventSummary(detail)} />

                {detail && detail.stops.length > 0 ? (
                  <View className="gap-2 pt-2">
                    <Text className="text-sm font-semibold text-foreground">Route stops</Text>
                    {detail.stops.map((stop) => {
                      const events = detail.trip.stopEvents.filter((e) => e.stopId === stop.id)
                      const lastEvent = events[events.length - 1]
                      return (
                        <View
                          key={stop.id}
                          className="flex-row items-start gap-2 rounded-lg border border-border p-3"
                        >
                          <Text className="w-8 text-sm font-semibold text-muted-foreground">
                            {String(stop.sequence).padStart(2, "0")}
                          </Text>
                          <View className="min-w-0 flex-1">
                            <Text className="text-sm font-medium text-foreground">{stop.stopName}</Text>
                            <Text className="text-xs text-muted-foreground">
                              Scheduled · {stop.arrivalTimeDisplay ?? stop.arrivalTime}
                            </Text>
                            {lastEvent ? (
                              <Text className="mt-1 text-xs text-muted-foreground">
                                {lastEvent.eventType.replace(/_/g, " ")} ·{" "}
                                {formatDisplayDateTime(lastEvent.recordedAt)}
                              </Text>
                            ) : null}
                          </View>
                        </View>
                      )
                    })}
                  </View>
                ) : null}
              </>
            )}
          </BottomSheetScrollView>
        </>
      ) : null}
    </BottomSheetModal>
  )
}