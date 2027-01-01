import * as Location from "expo-location"
import { router } from "expo-router"
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react"

import { isAuthError, isPasswordChangeRequired, toApiFailure } from "@/services/api/api-error"
import { setDriverApiSession } from "@/services/api/client"
import {
  endDriverTrip,
  fetchDriverAssignment,
  fetchDriverMe,
  fetchDriverStudents,
  fetchDriverTripTracking,
  logoutDriver,
  prepareAndStartTrip,
} from "@/services/driver/driver-api"
import type {
  DriverAssignmentResponse,
  DriverPortalUser,
  DriverStudent,
  DriverTrackingDetail,
  TransportScheduleType,
} from "@/services/driver/types"
import { clearDriverSession, readDriverSession } from "@/services/auth/session-store"
import {
  resumeBackgroundTrackingIfNeeded,
  stopBackgroundTracking,
} from "@/services/location/background-tracking"

type BootState = "checking" | "signed-out" | "ready" | "error"

type GpsState = {
  permission: Location.PermissionStatus | "unknown"
  servicesEnabled: boolean | null
  coords: { latitude: number; longitude: number } | null
  trackingActive: boolean
  trackingError: string | null
}

type DriverDashboardContextValue = {
  boot: BootState
  bootError: string | null
  assignmentData: DriverAssignmentResponse | null
  user: DriverPortalUser | null
  scheduleType: TransportScheduleType
  setScheduleType: (value: TransportScheduleType) => void
  students: DriverStudent[]
  studentsLoading: boolean
  studentsBySchedule: Record<TransportScheduleType, DriverStudent[]>
  studentsLoadingBySchedule: Record<TransportScheduleType, boolean>
  trackingDetail: DriverTrackingDetail | null
  trackingLoading: boolean
  gps: GpsState
  tripActionPending: boolean
  tripActionError: { scheduleType: TransportScheduleType; message: string } | null
  clearTripActionError: () => void
  refreshAll: () => Promise<void>
  reloadSession: () => Promise<void>
  startTrip: (scheduleType: TransportScheduleType) => Promise<boolean>
  endTrip: () => Promise<boolean>
  logout: () => Promise<void>
}

const DriverDashboardContext = createContext<DriverDashboardContextValue | null>(null)

const EMPTY_STUDENTS: Record<TransportScheduleType, DriverStudent[]> = {
  morning_pickup: [],
  afternoon_drop: [],
}

const EMPTY_STUDENTS_LOADING: Record<TransportScheduleType, boolean> = {
  morning_pickup: false,
  afternoon_drop: false,
}

function firstAvailableSchedule(assignment: DriverAssignmentResponse["assignment"]): TransportScheduleType {
  const morning = assignment?.schedules.some((s) => s.scheduleType === "morning_pickup")
  if (morning) {
    return "morning_pickup"
  }
  return "afternoon_drop"
}

export function DriverDashboardProvider({ children }: { children: ReactNode }) {
  const [boot, setBoot] = useState<BootState>("checking")
  const [bootError, setBootError] = useState<string | null>(null)
  const [assignmentData, setAssignmentData] = useState<DriverAssignmentResponse | null>(null)
  const [user, setUser] = useState<DriverPortalUser | null>(null)
  const [scheduleType, setScheduleType] = useState<TransportScheduleType>("morning_pickup")
  const [studentsBySchedule, setStudentsBySchedule] =
    useState<Record<TransportScheduleType, DriverStudent[]>>(EMPTY_STUDENTS)
  const [studentsLoadingBySchedule, setStudentsLoadingBySchedule] =
    useState<Record<TransportScheduleType, boolean>>(EMPTY_STUDENTS_LOADING)
  const [trackingDetail, setTrackingDetail] = useState<DriverTrackingDetail | null>(null)
  const [trackingLoading, setTrackingLoading] = useState(false)
  const [tripActionPending, setTripActionPending] = useState(false)
  const [tripActionError, setTripActionError] = useState<{
    scheduleType: TransportScheduleType
    message: string
  } | null>(null)
  const [gps, setGps] = useState<GpsState>({
    permission: "unknown",
    servicesEnabled: null,
    coords: null,
    trackingActive: false,
    trackingError: null,
  })

  const syncGpsStatus = useCallback(async () => {
    const fg = await Location.getForegroundPermissionsAsync()
    const servicesEnabled = await Location.hasServicesEnabledAsync()
  let coords: { latitude: number; longitude: number } | null = null
    if (fg.granted && servicesEnabled) {
      try {
        const pos = await Location.getLastKnownPositionAsync({ maxAge: 60_000 })
        if (pos) {
          coords = { latitude: pos.coords.latitude, longitude: pos.coords.longitude }
        }
      } catch {
        coords = null
      }
    }
    setGps((prev) => ({
      ...prev,
      permission: fg.status,
      servicesEnabled,
      coords,
    }))
  }, [])

  const loadStudents = useCallback(async (type: TransportScheduleType) => {
    setStudentsLoadingBySchedule((prev) => ({ ...prev, [type]: true }))
    try {
      const result = await fetchDriverStudents(type)
      setStudentsBySchedule((prev) => ({ ...prev, [type]: result.students }))
    } catch {
      setStudentsBySchedule((prev) => ({ ...prev, [type]: [] }))
    } finally {
      setStudentsLoadingBySchedule((prev) => ({ ...prev, [type]: false }))
    }
  }, [])

  const loadAllStudents = useCallback(async () => {
    await Promise.all([
      loadStudents("morning_pickup"),
      loadStudents("afternoon_drop"),
    ] as const)
  }, [loadStudents])

  const loadTracking = useCallback(async (tripId: string | null | undefined) => {
    if (!tripId) {
      setTrackingDetail(null)
      return
    }
    setTrackingLoading(true)
    try {
      const detail = await fetchDriverTripTracking(tripId)
      setTrackingDetail(detail)
    } catch {
      setTrackingDetail(null)
    } finally {
      setTrackingLoading(false)
    }
  }, [])

  const handleAuthFailure = useCallback(async (caught: unknown) => {
    const failure = toApiFailure(caught)
    if (isPasswordChangeRequired(failure)) {
      router.replace("/(auth)/change-password")
      return true
    }
    if (isAuthError(failure)) {
      await clearDriverSession()
      setBoot("signed-out")
      return true
    }
    return false
  }, [])

  const refreshAll = useCallback(async () => {
    const [payload, me] = await Promise.all([fetchDriverAssignment(), fetchDriverMe()])
    setAssignmentData(payload)
    setUser(me.user)
    const journey =
      payload.activeTrip?.scheduleType ??
      (payload.assignment ? firstAvailableSchedule(payload.assignment) : scheduleType)
    setScheduleType(journey)
    const activeId = payload.activeTrip?.id
    await loadAllStudents()
    await loadTracking(activeId)
    if (
      activeId &&
      payload.activeTrip &&
      (payload.activeTrip.status === "active" || payload.activeTrip.status === "paused")
    ) {
      const resumed = await resumeBackgroundTrackingIfNeeded(activeId)
      setGps((prev) => ({
        ...prev,
        trackingActive: resumed,
        trackingError: resumed ? null : "Location tracking could not start. Check permissions in Settings.",
      }))
    } else {
      setGps((prev) => ({ ...prev, trackingActive: false, trackingError: null }))
    }
    await syncGpsStatus()
  }, [loadAllStudents, loadTracking, syncGpsStatus])

  const reloadSession = useCallback(async () => {
    setBoot("checking")
    const stored = await readDriverSession()
    if (!stored) {
      setBoot("signed-out")
      return
    }
    setDriverApiSession(stored.accessToken, stored.schoolCode)
    try {
      const me = await fetchDriverMe()
      setUser(me.user)
      await refreshAll()
      setBootError(null)
      setBoot("ready")
    } catch (caught) {
      if (await handleAuthFailure(caught)) {
        return
      }
      setBootError(toApiFailure(caught).message)
      setBoot("error")
    }
  }, [handleAuthFailure, refreshAll])

  useEffect(() => {
    const handle = setTimeout(() => {
      void reloadSession()
    }, 0)
    return () => clearTimeout(handle)
  }, [reloadSession])

  const setScheduleTypeAndLoad = useCallback(
    (value: TransportScheduleType) => {
      setScheduleType(value)
      setTripActionError(null)
      if (boot === "ready") {
        void loadStudents(value)
      }
    },
    [boot, loadStudents],
  )

  useEffect(() => {
    if (boot !== "ready" || !assignmentData?.activeTrip) {
      return
    }
    const tripId = assignmentData.activeTrip.id
    const interval = setInterval(() => {
      void syncGpsStatus()
      void loadTracking(tripId)
    }, 20_000)
    return () => clearInterval(interval)
  }, [assignmentData?.activeTrip?.id, boot, loadTracking, syncGpsStatus])

  const startTrip = useCallback(
    async (journey: TransportScheduleType) => {
      setTripActionPending(true)
      setTripActionError(null)
      try {
        if (!assignmentData?.assignment) {
          setTripActionError({
            scheduleType: journey,
            message: "No vehicle or route is assigned.",
          })
          return false
        }
        const schedule = assignmentData.assignment.schedules.find((s) => s.scheduleType === journey)
        if (!schedule || schedule.stops.length === 0) {
          setTripActionError({
            scheduleType: journey,
            message: "This journey is not configured on your route.",
          })
          return false
        }
        const completed = assignmentData.completedTripsToday?.[journey]
        if (completed?.endedAt) {
          setTripActionError({
            scheduleType: journey,
            message: "This journey is already completed for today.",
          })
          return false
        }
        const active = assignmentData.activeTrip
        if (active) {
          if (active.scheduleType !== journey) {
            setTripActionError({
              scheduleType: journey,
              message: "Finish the other journey's trip before starting this one.",
            })
            return false
          }
          if (active.status === "active" || active.status === "paused") {
            setTripActionError({
              scheduleType: journey,
              message: "This trip is already in progress.",
            })
            return false
          }
        }
        const permission = await Location.requestForegroundPermissionsAsync()
        if (!permission.granted) {
          setTripActionError({
            scheduleType: journey,
            message: "Location permission is required to start a trip.",
          })
          await syncGpsStatus()
          return false
        }
        const servicesEnabled = await Location.hasServicesEnabledAsync()
        if (!servicesEnabled) {
          setTripActionError({
            scheduleType: journey,
            message: "Turn on GPS on this device to start tracking.",
          })
          await syncGpsStatus()
          return false
        }
        const tripId = await prepareAndStartTrip(journey)
        const resumed = await resumeBackgroundTrackingIfNeeded(tripId)
        setGps((prev) => ({
          ...prev,
          trackingActive: resumed,
          trackingError: resumed ? null : "Trip started but live GPS could not start. Check location permissions.",
        }))
        await refreshAll()
        return true
      } catch (caught) {
        if (await handleAuthFailure(caught)) {
          return false
        }
        setTripActionError({
          scheduleType: journey,
          message: toApiFailure(caught).message,
        })
        return false
      } finally {
        setTripActionPending(false)
      }
    },
    [assignmentData, handleAuthFailure, refreshAll, syncGpsStatus],
  )

  const endTrip = useCallback(async () => {
    const tripId = assignmentData?.activeTrip?.id
    if (!tripId) {
      return false
    }
    setTripActionPending(true)
    setTripActionError(null)
    try {
      await stopBackgroundTracking()
      await endDriverTrip(tripId)
      setGps((prev) => ({ ...prev, trackingActive: false, trackingError: null }))
      await refreshAll()
      return true
    } catch (caught) {
      if (await handleAuthFailure(caught)) {
        return false
      }
      const journey = assignmentData?.activeTrip?.scheduleType ?? scheduleType
      setTripActionError({
        scheduleType: journey,
        message: toApiFailure(caught).message,
      })
      return false
    } finally {
      setTripActionPending(false)
    }
  }, [assignmentData?.activeTrip?.id, assignmentData?.activeTrip?.scheduleType, handleAuthFailure, refreshAll, scheduleType])

  const logout = useCallback(async () => {
    try {
      if (assignmentData?.activeTrip) {
        throw new Error("End the active trip before logging out.")
      }
      await stopBackgroundTracking()
      await logoutDriver()
    } catch {
      // Still clear local session if network fails after trip ended.
    }
    await clearDriverSession()
    setBoot("signed-out")
    router.replace("/(auth)/login")
  }, [assignmentData])

  const clearTripActionError = useCallback(() => setTripActionError(null), [])

  const students = studentsBySchedule[scheduleType]
  const studentsLoading = studentsLoadingBySchedule[scheduleType]

  const value = useMemo(
    () => ({
      boot,
      bootError,
      assignmentData,
      user,
      scheduleType,
      setScheduleType: setScheduleTypeAndLoad,
      students,
      studentsLoading,
      studentsBySchedule,
      studentsLoadingBySchedule,
      trackingDetail,
      trackingLoading,
      gps,
      tripActionPending,
      tripActionError,
      clearTripActionError,
      refreshAll,
      reloadSession,
      startTrip,
      endTrip,
      logout,
    }),
    [
      assignmentData,
      boot,
      bootError,
      endTrip,
      gps,
      logout,
      refreshAll,
      reloadSession,
      scheduleType,
      setScheduleTypeAndLoad,
      startTrip,
      students,
      studentsLoading,
      studentsBySchedule,
      studentsLoadingBySchedule,
      trackingDetail,
      trackingLoading,
      clearTripActionError,
      tripActionError,
      tripActionPending,
      user,
    ],
  )

  return <DriverDashboardContext.Provider value={value}>{children}</DriverDashboardContext.Provider>
}

export function useDriverDashboard() {
  const ctx = useContext(DriverDashboardContext)
  if (!ctx) {
    throw new Error("useDriverDashboard must be used within DriverDashboardProvider")
  }
  return ctx
}