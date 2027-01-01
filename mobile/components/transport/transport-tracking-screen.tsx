import { useCallback, useEffect, useRef, useState } from "react"
import { RefreshControl, Text, View } from "react-native"
import { ScrollView } from "react-native-gesture-handler"
import { useSafeAreaInsets } from "react-native-safe-area-context"
import { useSharedValue } from "react-native-reanimated"

import { useAuth } from "../../hooks/use-auth"
import { useTransportScheduleType } from "../../hooks/use-transport-schedule-type"
import { PRIMARY_COLOR } from "../../lib/theme-colors"
import {
  transportTripShowsFamilyTracking,
  type TransportTrackingScheduleType,
} from "../../lib/transport-tracking-copy"
import {
  fetchTransportTracking,
  type TransportTrackingResponse,
} from "../../services/portal/transport-api"
import { ScreenHeader } from "../navigation/screen-header"
import { ErrorState, LoadingState } from "../states/screen-state"
import { TransportLiveTrackingTimeline } from "./transport-live-tracking-timeline"
import { TransportSchedulePager } from "./transport-schedule-pager"
import { TransportTrackingBusDriverCard } from "./transport-tracking-bus-driver-card"
import { TransportTrackingEmptyState } from "./transport-tracking-empty-state"
import { TransportTrackingScheduleToggle } from "./transport-tracking-schedule-toggle"

const LIVE_POLL_MS = 12_000
const SCHEDULE_TYPES: TransportTrackingScheduleType[] = ["morning_pickup", "afternoon_drop"]

export function TransportTrackingScreen({ title, role }: { title: string; role: "parent" | "student" }) {
  const insets = useSafeAreaInsets()
  const { user, getAccessToken } = useAuth()
  const { scheduleType, setScheduleType } = useTransportScheduleType()
  const scrollX = useSharedValue(0)
  const pageWidth = useSharedValue(0)
  const latestRequest = useRef<Partial<Record<TransportTrackingScheduleType, number>>>({})
  const [cache, setCache] = useState<Partial<Record<TransportTrackingScheduleType, TransportTrackingResponse>>>({})
  const [pageLoading, setPageLoading] = useState<Record<TransportTrackingScheduleType, boolean>>({
    morning_pickup: true,
    afternoon_drop: true,
  })
  const [pageErrors, setPageErrors] = useState<Partial<Record<TransportTrackingScheduleType, string>>>({})
  const [refreshingType, setRefreshingType] = useState<TransportTrackingScheduleType | null>(null)

  const loadSchedule = useCallback(
    async (type: TransportTrackingScheduleType, options?: { silent?: boolean }) => {
      if (!user) {
        setPageLoading({ morning_pickup: false, afternoon_drop: false })
        return
      }
      const token = getAccessToken()
      if (!token) {
        setPageErrors({ morning_pickup: "Sign in to view bus tracking.", afternoon_drop: "Sign in to view bus tracking." })
        setPageLoading({ morning_pickup: false, afternoon_drop: false })
        return
      }

      const request = (latestRequest.current[type] ?? 0) + 1
      latestRequest.current[type] = request

      if (options?.silent) {
        setRefreshingType(type)
      } else {
        setPageLoading((previous) => ({ ...previous, [type]: true }))
      }
      setPageErrors((previous) => {
        const next = { ...previous }
        delete next[type]
        return next
      })

      try {
        const response = await fetchTransportTracking(user.schoolCode, token, type)
        if (latestRequest.current[type] !== request) {
          return
        }
        setCache((previous) => ({ ...previous, [type]: response }))
      } catch (caught) {
        if (latestRequest.current[type] === request) {
          const message = caught instanceof Error ? caught.message : "Could not load bus tracking."
          setPageErrors((previous) => ({ ...previous, [type]: message }))
        }
      } finally {
        if (latestRequest.current[type] === request) {
          setPageLoading((previous) => ({ ...previous, [type]: false }))
          setRefreshingType((current) => (current === type ? null : current))
        }
      }
    },
    [getAccessToken, user],
  )

  useEffect(() => {
    if (!user) {
      return
    }
    for (const type of SCHEDULE_TYPES) {
      void loadSchedule(type)
    }
  }, [loadSchedule, user])

  const activeData = cache[scheduleType]
  const activeTrip = activeData?.tracking?.trip
  const tripLive = activeTrip != null && transportTripShowsFamilyTracking(activeTrip.status)

  useEffect(() => {
    if (!tripLive) {
      return
    }
    const timer = setInterval(() => {
      void loadSchedule(scheduleType, { silent: true })
    }, LIVE_POLL_MS)
    return () => clearInterval(timer)
  }, [tripLive, loadSchedule, scheduleType])

  const renderPage = (pageScheduleType: TransportTrackingScheduleType) => {
    const data = cache[pageScheduleType]
    const loading = pageLoading[pageScheduleType] && !data
    const error = pageErrors[pageScheduleType]
    const refreshing = refreshingType === pageScheduleType

    if (loading) {
      return <LoadingState message="Loading bus tracking…" />
    }
    if (error && !data) {
      return <ErrorState message={error} onRetry={() => void loadSchedule(pageScheduleType)} />
    }

    const tracking = data?.tracking
    const assignment = tracking?.assignment?.assignment
    const trip = tracking?.trip
    const pageTripLive = trip != null && transportTripShowsFamilyTracking(trip.status)
    const route = assignment?.route
    const vehicleType = trip?.vehicleType ?? route?.vehicle?.vehicleType ?? "bus"
    const vehicleRegistration = trip?.vehicleRegistration ?? route?.vehicle?.registrationNumber ?? null

    return (
      <ScrollView
        className="flex-1 px-4"
        contentContainerStyle={{ paddingBottom: insets.bottom + 24, gap: 16, paddingTop: 16, flexGrow: 1 }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => void loadSchedule(pageScheduleType, { silent: true })}
            tintColor={PRIMARY_COLOR}
            colors={[PRIMARY_COLOR]}
          />
        }
      >
        {!pageTripLive || !assignment ? (
          <TransportTrackingEmptyState
            scheduleType={pageScheduleType}
            onRefresh={() => void loadSchedule(pageScheduleType, { silent: true })}
            refreshing={refreshing}
          />
        ) : (
          <>
            <TransportLiveTrackingTimeline
              vehicleType={vehicleType}
              scheduleType={pageScheduleType}
              stops={tracking.stops ?? []}
              stopEvents={trip.stopEvents ?? []}
              lastGpsAt={trip.lastGpsAt}
              latestLocation={trip.latestLocation ?? null}
              tripStatus={trip.status}
              pickupStop={assignment.pickupStop}
              dropStop={assignment.dropStop}
            />
            <TransportTrackingBusDriverCard
              vehicleType={vehicleType}
              registrationNumber={vehicleRegistration}
              routeName={route?.routeName ?? null}
              driverName={route?.driverName ?? null}
              driverMobile={route?.driverMobile ?? null}
            />
          </>
        )}
      </ScrollView>
    )
  }

  return (
    <View className="flex-1 bg-background">
      <ScreenHeader title={title} showBack right={role === "parent" ? undefined : null} />
      <View className="border-border border-b px-4 py-3">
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
        morningPage={renderPage("morning_pickup")}
        afternoonPage={renderPage("afternoon_drop")}
      />
    </View>
  )
}