import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { ActivityIndicator, Pressable, ScrollView, Text, TextInput, View } from "react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"
import { Ionicons } from "@expo/vector-icons"
import {
  BottomSheetBackdrop,
  BottomSheetModal,
  BottomSheetScrollView,
  type BottomSheetBackdropProps,
} from "@gorhom/bottom-sheet"

import { useAuth } from "../../hooks/use-auth"
import { ScreenHeader } from "../navigation/screen-header"
import {
  fetchTransportRoute,
  fetchTransportRoutes,
  type TransportRouteDetail,
  type TransportRouteListItem,
} from "../../services/portal/transport-api"
import { TransportRouteDetailContent } from "./transport-route-detail-content"

const vehicleTypeLabel: Record<string, string> = {
  bus: "Bus",
  mini_bus: "Mini bus",
  van: "Van",
  other: "Other",
}

function scheduleLabel(summary: string) {
  if (summary === "both") return "Morning | Afternoon"
  if (summary === "morning") return "Morning"
  if (summary === "afternoon") return "Afternoon"
  return "-"
}

export function TransportRoutesScreen({
  title,
  showBack,
}: {
  title: string
  showBack?: boolean
}) {
  const insets = useSafeAreaInsets()
  const { user, getAccessToken } = useAuth()
  const sheetRef = useRef<BottomSheetModal>(null)
  const snapPoints = useMemo(() => ["75%", "85%"], [])
  const [routes, setRoutes] = useState<TransportRouteListItem[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [search, setSearch] = useState("")
  const [detailLoading, setDetailLoading] = useState(false)
  const [detailError, setDetailError] = useState("")
  const [selectedRoute, setSelectedRoute] = useState<TransportRouteDetail | null>(null)
  const [pendingRouteId, setPendingRouteId] = useState<string | null>(null)

  const renderBackdrop = useCallback(
    (props: BottomSheetBackdropProps) => (
      <BottomSheetBackdrop {...props} disappearsOnIndex={-1} appearsOnIndex={0} opacity={0.5} />
    ),
    [],
  )

  const load = useCallback(async () => {
    if (!user) return
    const token = getAccessToken()
    if (!token) {
      setError("Sign in to view transport routes.")
      setLoading(false)
      return
    }
    setLoading(true)
    setError("")
    try {
      const result = await fetchTransportRoutes(user.schoolCode, token, { q: search.trim() || undefined })
      setRoutes(result.routes)
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Routes could not be loaded.")
      setRoutes([])
    } finally {
      setLoading(false)
    }
  }, [getAccessToken, search, user])

  useEffect(() => {
    void load()
  }, [load])

  const openRouteDetail = useCallback(
    async (routeId: string) => {
      if (!user) return
      const token = getAccessToken()
      if (!token) return
      setPendingRouteId(routeId)
      setSelectedRoute(null)
      setDetailError("")
      setDetailLoading(true)
      sheetRef.current?.present()
      try {
        const result = await fetchTransportRoute(user.schoolCode, token, routeId)
        setSelectedRoute(result.route)
      } catch (caught) {
        setDetailError(caught instanceof Error ? caught.message : "Route could not be loaded.")
      } finally {
        setDetailLoading(false)
      }
    },
    [getAccessToken, user],
  )

  const retryDetail = useCallback(() => {
    if (pendingRouteId) {
      void openRouteDetail(pendingRouteId)
    }
  }, [openRouteDetail, pendingRouteId])

  return (
    <View className="flex-1 bg-background">
      <ScreenHeader title={title} showBack={showBack} />
      <ScrollView
        className="flex-1 px-4"
        contentContainerStyle={{ paddingTop: 12, paddingBottom: insets.bottom + 24, gap: 12 }}
        keyboardShouldPersistTaps="handled"
      >
        <Text className="text-sm text-muted-foreground">
          View school bus routes, stops, timings and driver information.
        </Text>
        <TextInput
          className="rounded-xl border border-border bg-background px-3 py-2.5 text-base text-foreground"
          placeholder="Search route, bus, or driver"
          value={search}
          onChangeText={setSearch}
          onSubmitEditing={() => void load()}
          returnKeyType="search"
        />
        {loading ? <ActivityIndicator className="py-8" color="#625DF2" /> : null}
        {error ? (
          <View className="gap-2">
            <Text className="text-destructive text-sm">{error}</Text>
            <Pressable onPress={() => void load()} className="self-start rounded-lg border border-border px-3 py-2">
              <Text className="text-sm text-foreground">Retry</Text>
            </Pressable>
          </View>
        ) : null}
        {!loading && !error && routes.length === 0 ? (
          <Text className="py-8 text-center text-muted-foreground">No transport routes are currently available.</Text>
        ) : null}
        {routes.map((route) => (
          <Pressable
            key={route.id}
            accessibilityRole="button"
            onPress={() => void openRouteDetail(route.id)}
            className="rounded-2xl border border-border bg-background p-4"
          >
            <Text className="text-lg font-semibold text-foreground">{route.routeName}</Text>
            <Text className="text-sm text-muted-foreground">{route.routeCode}</Text>
            <Text className="mt-2 text-sm text-foreground">
              Bus {route.vehicleRegistration ?? "not assigned"}
              {route.vehicleType ? ` · ${vehicleTypeLabel[route.vehicleType] ?? route.vehicleType}` : ""}
            </Text>
            <Text className="text-sm text-muted-foreground">Driver: {route.driverName ?? "Not provided"}</Text>
            <Text className="mt-2 text-sm text-muted-foreground">
              {route.stopCount} stops · {scheduleLabel(route.scheduleSummary)}
            </Text>
            <View className="mt-3 flex-row items-center gap-1">
              <Text className="text-sm font-medium text-primary">View route details</Text>
              <Ionicons name="chevron-forward" size={16} color="#625DF2" />
            </View>
          </Pressable>
        ))}
      </ScrollView>

      <BottomSheetModal
        ref={sheetRef}
        index={0}
        snapPoints={snapPoints}
        enableDynamicSizing={false}
        enablePanDownToClose
        backdropComponent={renderBackdrop}
        backgroundStyle={{ backgroundColor: "#ffffff" }}
        handleIndicatorStyle={{ backgroundColor: "rgba(115, 115, 115, 0.4)" }}
        onDismiss={() => {
          setSelectedRoute(null)
          setDetailError("")
        }}
      >
        <View className="border-b border-border px-4 pb-3">
          <View className="flex-row items-center justify-between">
            <View className="flex-1 pr-3">
              <Text className="text-lg font-semibold text-foreground">Route details</Text>
              <Text className="mt-0.5 text-sm text-muted-foreground">Stops, timings and driver contact</Text>
            </View>
            <Pressable
              accessibilityRole="button"
              onPress={() => sheetRef.current?.dismiss()}
              className="h-9 w-9 items-center justify-center rounded-full bg-muted"
            >
              <Ionicons name="close" size={20} color="#525252" />
            </Pressable>
          </View>
        </View>
        <BottomSheetScrollView
          contentContainerStyle={{ paddingTop: 12, paddingBottom: insets.bottom + 16 }}
          keyboardShouldPersistTaps="handled"
        >
          <TransportRouteDetailContent
            route={selectedRoute}
            loading={detailLoading}
            error={detailError}
            onRetry={retryDetail}
          />
        </BottomSheetScrollView>
      </BottomSheetModal>
    </View>
  )
}