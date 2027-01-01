import { useCallback, useState } from "react"
import { ActivityIndicator, Text, View } from "react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"
import { useSharedValue } from "react-native-reanimated"

import { DriverTrackingJourneyPage } from "@/components/driver/driver-tracking-journey-page"
import { ActionConfirmModal } from "@/components/ui/action-confirm-modal"
import { TransportSchedulePager } from "@/components/transport/transport-schedule-pager"
import { TransportTrackingScheduleToggle } from "@/components/transport/transport-tracking-schedule-toggle"
import { useDriverDashboard } from "@/hooks/use-driver-dashboard"
import { journeyScheduleLabel } from "@/lib/transport-tracking-copy"
import { PRIMARY_COLOR } from "@/lib/theme-colors"

export default function DriverTrackingScreen() {
  const insets = useSafeAreaInsets()
  const scrollX = useSharedValue(0)
  const pageWidth = useSharedValue(0)
  const {
    assignmentData,
    scheduleType,
    setScheduleType,
    trackingDetail,
    trackingLoading,
    gps,
    tripActionPending,
    tripActionError,
    clearTripActionError,
    refreshAll,
    startTrip,
    endTrip,
    boot,
  } = useDriverDashboard()

  const [refreshing, setRefreshing] = useState(false)
  const [tripConfirm, setTripConfirm] = useState<"start" | "end" | null>(null)

  const startConfirmMessage =
    tripConfirm === "start" &&
    tripActionError?.scheduleType === scheduleType &&
    tripActionError.message
      ? tripActionError.message
      : `Start ${journeyScheduleLabel(scheduleType).toLowerCase()}? Live location sharing will begin once GPS is active.`

  const assignment = assignmentData?.assignment
  const activeTrip = assignmentData?.activeTrip ?? null

  const onRefresh = useCallback(() => {
    setRefreshing(true)
    void refreshAll().finally(() => setRefreshing(false))
  }, [refreshAll])

  const journeyPageProps = {
    assignment: assignment!,
    driverName: assignmentData?.driver?.name ?? null,
    activeTrip,
    trackingDetail,
    trackingLoading,
    gps,
    tripActionPending,
    refreshing,
    onRefresh,
    contentPaddingBottom: insets.bottom + 24,
    onStartTrip: () => {
      clearTripActionError()
      setTripConfirm("start")
    },
    onEndTrip: () => setTripConfirm("end"),
  }

  const completedTripsToday = assignmentData?.completedTripsToday

  if (boot === "checking") {
    return (
      <View className="flex-1 items-center justify-center bg-background">
        <ActivityIndicator color={PRIMARY_COLOR} />
      </View>
    )
  }

  return (
    <View className="flex-1 bg-background" style={{ paddingTop: insets.top + 12 }}>
      <Text className="mb-3 px-4 text-xl font-semibold text-foreground">Tracking</Text>

      {!assignment ? (
        <Text className="px-4 text-sm text-muted-foreground">No route is assigned yet.</Text>
      ) : (
        <>
          <View className="border-border border-b px-4 pb-3">
            <TransportTrackingScheduleToggle
              scheduleType={scheduleType}
              onScheduleTypeChange={setScheduleType}
              scrollX={scrollX}
              pagerPageWidth={pageWidth}
            />
          </View>
          <TransportSchedulePager
            scheduleType={scheduleType}
            onPageChange={setScheduleType}
            scrollX={scrollX}
            pageWidth={pageWidth}
            morningPage={
              <DriverTrackingJourneyPage
                pageScheduleType="morning_pickup"
                completedTrip={completedTripsToday?.morning_pickup}
                {...journeyPageProps}
              />
            }
            afternoonPage={
              <DriverTrackingJourneyPage
                pageScheduleType="afternoon_drop"
                completedTrip={completedTripsToday?.afternoon_drop}
                {...journeyPageProps}
              />
            }
          />
        </>
      )}

      <ActionConfirmModal
        visible={tripConfirm === "start"}
        title="Start trip?"
        message={startConfirmMessage}
        confirmLabel="Start trip"
        confirmTone="primary"
        loading={tripActionPending}
        onConfirm={() => {
          void startTrip(scheduleType).then((ok) => ok && setTripConfirm(null))
        }}
        onCancel={() => !tripActionPending && setTripConfirm(null)}
      />
      <ActionConfirmModal
        visible={tripConfirm === "end"}
        title="End trip?"
        message="End this trip? Live tracking will stop."
        confirmLabel="End trip"
        confirmTone="destructive"
        loading={tripActionPending}
        onConfirm={() => {
          void endTrip().then((ok) => ok && setTripConfirm(null))
        }}
        onCancel={() => !tripActionPending && setTripConfirm(null)}
      />
    </View>
  )
}