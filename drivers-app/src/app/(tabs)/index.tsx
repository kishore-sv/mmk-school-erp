import { useCallback, useState } from "react"
import { ActivityIndicator, ScrollView, Text, View } from "react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"
import { Ionicons } from "@expo/vector-icons"

import { AssignedStudentsCard } from "@/components/driver/assigned-students-card"
import { DriverGreetingCard } from "@/components/driver/driver-greeting-card"
import { DriverSummaryStats } from "@/components/driver/driver-summary-stats"
import { DriverTrackingStatusCard } from "@/components/driver/driver-tracking-status-card"
import { DriverVehicleCard } from "@/components/driver/driver-vehicle-card"
import { DashboardSchoolCard } from "@/components/dashboard-school-card"
import { ActionConfirmModal } from "@/components/ui/action-confirm-modal"
import { PortalRefreshControl } from "@/components/ui/portal-refresh-control"
import { PrimaryButton } from "@/components/ui/primary-button"
import { useDriverDashboard } from "@/hooks/use-driver-dashboard"
import {
  canStartJourneyTrip,
  gpsTrackingErrorForJourney,
  journeyActiveTrip,
  otherJourneyTripHint,
} from "@/lib/driver-journey-trip-ui"
import { driverProfilePhotoUrl } from "@/lib/driver-profile-photo"
import { journeyScheduleLabel } from "@/lib/transport-tracking-copy"
import { PRIMARY_COLOR } from "@/lib/theme-colors"

export default function DriverHomeScreen() {
  const insets = useSafeAreaInsets()
  const {
    boot,
    bootError,
    assignmentData,
    user,
    scheduleType,
    setScheduleType,
    students,
    studentsLoading,
    studentsBySchedule,
    studentsLoadingBySchedule,
    gps,
    tripActionPending,
    tripActionError,
    clearTripActionError,
    refreshAll,
    startTrip,
    endTrip,
  } = useDriverDashboard()

  const [refreshing, setRefreshing] = useState(false)
  const [tripConfirm, setTripConfirm] = useState<"start" | "end" | null>(null)

  const onRefresh = useCallback(async () => {
    setRefreshing(true)
    try {
      await refreshAll()
    } finally {
      setRefreshing(false)
    }
  }, [refreshAll])

  if (boot === "checking") {
    return (
      <View className="flex-1 items-center justify-center bg-background">
        <ActivityIndicator color={PRIMARY_COLOR} />
      </View>
    )
  }

  if (boot === "error") {
    return (
      <View className="flex-1 items-center justify-center gap-3 bg-background px-6">
        <Ionicons name="cloud-offline-outline" size={40} color="#94a3b8" />
        <Text className="text-center text-base font-semibold text-foreground">Could not load dashboard</Text>
        <Text className="text-center text-sm text-muted-foreground">{bootError}</Text>
        <PrimaryButton label="Try again" onPress={() => void onRefresh()} />
      </View>
    )
  }

  const assignment = assignmentData?.assignment
  const school = assignmentData?.school
  const driver = assignmentData?.driver
  const displayName = driver?.name ?? user?.displayName ?? "Driver"
  const schedule = assignment?.schedules.find((s) => s.scheduleType === scheduleType)
  const stopCount = schedule?.stops.length ?? 0
  const globalActiveTrip = assignmentData?.activeTrip ?? null
  const completedTrip = assignmentData?.completedTripsToday?.[scheduleType]
  const journeyTrip = journeyActiveTrip(globalActiveTrip, scheduleType)
  const driverPhotoUrl = driverProfilePhotoUrl(assignmentData, user)

  const startConfirmMessage =
    tripConfirm === "start" &&
    tripActionError?.scheduleType === scheduleType &&
    tripActionError.message
      ? tripActionError.message
      : `Start ${journeyScheduleLabel(scheduleType).toLowerCase()}? Live location sharing will begin once GPS is active.`

  return (
    <View className="flex-1 bg-background">
      <ScrollView
        contentContainerStyle={{
          paddingTop: insets.top + 12,
          paddingBottom: insets.bottom + 24,
          paddingHorizontal: 16,
          gap: 16,
        }}
        refreshControl={<PortalRefreshControl refreshing={refreshing} onRefresh={() => void onRefresh()} />}
      >
        {school ? (
          <DashboardSchoolCard
            schoolName={school.name}
            schoolLogoUrl={school.logoUrl ?? user?.schoolLogoUrl}
            schoolCode={school.code}
          />
        ) : null}

        {!assignment ? (
          <View className="items-center gap-2 py-12">
            <Ionicons name="bus-outline" size={40} color="#94a3b8" />
            <Text className="text-center text-base font-semibold text-foreground">No vehicle or route assigned</Text>
            <Text className="text-center text-sm text-muted-foreground">
              Contact your school administration if you expected an assignment today.
            </Text>
          </View>
        ) : (
          <>
            <DriverGreetingCard
              displayName={displayName}
              photoUrl={driverPhotoUrl}
              avatarSeed={user?.entityId}
            />
            <DriverVehicleCard assignment={assignment} driverName={driver?.name ?? null} />
            <DriverSummaryStats studentCount={students.length} stopCount={stopCount} />
            <DriverTrackingStatusCard
              activeTrip={journeyTrip}
              completedTrip={completedTrip}
              gpsPermissionGranted={gps.permission === "granted"}
              gpsServicesEnabled={gps.servicesEnabled}
              coords={gps.coords}
              trackingActive={gps.trackingActive && journeyTrip != null}
              trackingError={gpsTrackingErrorForJourney({
                globalActiveTrip,
                scheduleType,
                trackingActive: gps.trackingActive,
                trackingError: gps.trackingError,
              })}
              otherJourneyHint={otherJourneyTripHint(globalActiveTrip, scheduleType)}
              onStartTrip={() => {
                clearTripActionError()
                setTripConfirm("start")
              }}
              onEndTrip={() => setTripConfirm("end")}
              pending={tripActionPending}
              canStart={canStartJourneyTrip({
                assignment: assignment ?? null,
                scheduleType,
                globalActiveTrip,
                completedTrip,
              })}
              scheduleType={scheduleType}
            />
            <AssignedStudentsCard
              scheduleType={scheduleType}
              onScheduleTypeChange={setScheduleType}
              studentsBySchedule={studentsBySchedule}
              studentsLoadingBySchedule={studentsLoadingBySchedule}
            />
          </>
        )}
      </ScrollView>

      <ActionConfirmModal
        visible={tripConfirm === "start"}
        title="Start trip?"
        message={startConfirmMessage}
        confirmLabel="Start trip"
        confirmTone="primary"
        loading={tripActionPending}
        onConfirm={() => {
          void startTrip(scheduleType).then((ok) => {
            if (ok) {
              setTripConfirm(null)
            }
          })
        }}
        onCancel={() => {
          if (!tripActionPending) {
            setTripConfirm(null)
          }
        }}
      />
      <ActionConfirmModal
        visible={tripConfirm === "end"}
        title="End trip?"
        message="End this trip? Live bus tracking for this journey will stop."
        confirmLabel="End trip"
        confirmTone="destructive"
        loading={tripActionPending}
        onConfirm={() => {
          void endTrip().then((ok) => {
            if (ok) {
              setTripConfirm(null)
            }
          })
        }}
        onCancel={() => {
          if (!tripActionPending) {
            setTripConfirm(null)
          }
        }}
      />
    </View>
  )
}