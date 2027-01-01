import { useCallback, useEffect, useState } from "react"
import { ActivityIndicator, ScrollView, Text, View } from "react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"
import { useSharedValue } from "react-native-reanimated"
import { Ionicons } from "@expo/vector-icons"

import { useAuth } from "../../hooks/use-auth"
import { useTransportScheduleType } from "../../hooks/use-transport-schedule-type"
import type { TransportTrackingScheduleType } from "../../lib/transport-tracking-copy"
import {
  fetchTransportAssignment,
  type TransportAssignmentResponse,
} from "../../services/portal/transport-api"
import { ScreenHeader } from "../navigation/screen-header"
import { TransportRouteTimeline } from "./transport-route-timeline"
import { TransportSchedulePager } from "./transport-schedule-pager"
import { TransportTrackingScheduleToggle } from "./transport-tracking-schedule-toggle"
import { TransportVehicleHeader } from "./transport-vehicle-header"

export function TransportAssignmentScreen({
  title,
  showBack,
}: {
  title: string
  showBack?: boolean
}) {
  const insets = useSafeAreaInsets()
  const { user, getAccessToken } = useAuth()
  const [data, setData] = useState<TransportAssignmentResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const { scheduleType, setScheduleType } = useTransportScheduleType()
  const scrollX = useSharedValue(0)
  const pageWidth = useSharedValue(0)
  const load = useCallback(async () => {
    if (!user) return
    const token = getAccessToken()
    if (!token) {
      setError("Sign in to view transport.")
      setLoading(false)
      return
    }
    setLoading(true)
    setError("")
    try {
      const result = await fetchTransportAssignment(user.schoolCode, token)
      setData(result)
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Transport could not be loaded.")
      setData(null)
    } finally {
      setLoading(false)
    }
  }, [getAccessToken, user])

  useEffect(() => {
    void load()
  }, [load])

  const schedules = data?.assignment?.route.schedules ?? []

  const renderPage = (pageScheduleType: TransportTrackingScheduleType) => {
    const activeSchedules = schedules.filter((schedule) => schedule.scheduleType === pageScheduleType)

    if (loading) {
      return (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator />
        </View>
      )
    }
    if (error) {
      return (
        <View className="flex-1 items-center justify-center px-6">
          <Ionicons name="bus-outline" size={40} color="#94a3b8" />
          <Text className="text-muted-foreground mt-3 text-center text-sm">{error}</Text>
        </View>
      )
    }
    if (!data?.assignment) {
      return (
        <View className="flex-1 items-center justify-center px-6">
          <Ionicons name="bus-outline" size={40} color="#94a3b8" />
          <Text className="mt-3 text-center text-base font-medium">No transport assigned</Text>
          <Text className="text-muted-foreground mt-2 text-center text-sm">
            No transport route has been assigned for this academic year. Please contact your school administration.
          </Text>
        </View>
      )
    }

    return (
      <ScrollView className="flex-1 px-4" contentContainerStyle={{ paddingBottom: insets.bottom + 24, paddingTop: 16 }}>
        <Text className="text-muted-foreground mb-4 text-sm">
          {data.academicYear.name} · {data.assignment.route.routeName}
        </Text>
        <TransportVehicleHeader route={data.assignment.route} />
        <View className="mt-5">
          <Text className="text-muted-foreground mb-3 text-xs font-semibold">Route stops</Text>
          {activeSchedules.length === 0 ? (
            <Text className="text-muted-foreground text-sm">
              No stops are configured for{" "}
              {pageScheduleType === "morning_pickup" ? "morning pickup" : "afternoon drop"} on this route.
            </Text>
          ) : (
            <TransportRouteTimeline
              schedules={activeSchedules}
              pickupStop={data.assignment.pickupStop ?? null}
              dropStop={data.assignment.dropStop ?? null}
              vehicleType={data.assignment.route.vehicle?.vehicleType}
            />
          )}
        </View>
        {data.assignment.remarks ? (
          <Text className="text-muted-foreground mt-4 text-xs">{data.assignment.remarks}</Text>
        ) : null}
      </ScrollView>
    )
  }

  return (
    <View className="flex-1 bg-background">
      <ScreenHeader title={title} showBack={showBack} />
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