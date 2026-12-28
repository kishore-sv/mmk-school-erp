import { useCallback, useEffect, useState } from "react"
import { ActivityIndicator, Linking, Pressable, ScrollView, Text, View } from "react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"
import { Ionicons } from "@expo/vector-icons"

import { useAuth } from "../../hooks/use-auth"
import { ScreenHeader } from "../navigation/screen-header"
import {
  fetchTransportAssignment,
  type TransportAssignmentResponse,
} from "../../services/portal/transport-api"
import { TransportRouteDetailContent } from "./transport-route-detail-content"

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

  return (
    <View className="flex-1 bg-background" style={{ paddingTop: insets.top }}>
      <ScreenHeader title={title} showBack={showBack} />
      {loading ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator />
        </View>
      ) : error ? (
        <View className="flex-1 items-center justify-center px-6">
          <Ionicons name="bus-outline" size={40} color="#94a3b8" />
          <Text className="text-muted-foreground mt-3 text-center text-sm">{error}</Text>
        </View>
      ) : !data?.assignment ? (
        <View className="flex-1 items-center justify-center px-6">
          <Ionicons name="bus-outline" size={40} color="#94a3b8" />
          <Text className="mt-3 text-center text-base font-medium">No transport assigned</Text>
          <Text className="text-muted-foreground mt-2 text-center text-sm">
            No transport route has been assigned for this academic year. Please contact your school administration.
          </Text>
        </View>
      ) : (
        <ScrollView className="flex-1 px-4" contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}>
          <Text className="text-muted-foreground mb-4 text-sm">
            {data.academicYear.name} · {data.assignment.route.routeName}
          </Text>
          {(data.assignment.pickupStop || data.assignment.dropStop) && (
            <View className="mb-4 gap-2">
              {data.assignment.pickupStop ? (
                <View className="rounded-lg border border-border p-3">
                  <Text className="text-xs font-medium uppercase text-muted-foreground">Pickup</Text>
                  <Text className="mt-1 font-medium">{data.assignment.pickupStop.stopName}</Text>
                  <Text className="text-muted-foreground text-sm">
                    {data.assignment.pickupStop.arrivalTimeDisplay || data.assignment.pickupStop.arrivalTime}
                  </Text>
                </View>
              ) : null}
              {data.assignment.dropStop ? (
                <View className="rounded-lg border border-border p-3">
                  <Text className="text-xs font-medium uppercase text-muted-foreground">Drop</Text>
                  <Text className="mt-1 font-medium">{data.assignment.dropStop.stopName}</Text>
                  <Text className="text-muted-foreground text-sm">
                    {data.assignment.dropStop.arrivalTimeDisplay || data.assignment.dropStop.arrivalTime}
                  </Text>
                </View>
              ) : null}
            </View>
          )}
          <TransportRouteDetailContent route={data.assignment.route} />
          {data.assignment.route.driverMobile ? (
            <Pressable
              className="bg-primary mt-4 flex-row items-center justify-center gap-2 rounded-lg py-3"
              onPress={() => void Linking.openURL(`tel:${data.assignment!.route.driverMobile!.replace(/[^\d+]/g, "")}`)}
            >
              <Ionicons name="call-outline" size={18} color="#fff" />
              <Text className="font-medium text-white">Call driver</Text>
            </Pressable>
          ) : null}
        </ScrollView>
      )}
    </View>
  )
}