export type TransportScheduleType = "morning_pickup" | "afternoon_drop"

export type DriverStop = {
  id: string
  stopName: string
  sequence: number
  arrivalTime: string
  arrivalTimeDisplay?: string
  landmark?: string | null
  latitude?: number | null
  longitude?: number | null
}

export type DriverAssignment = {
  route: {
    id: string
    routeName: string
    routeCode?: string
  }
  vehicle: {
    id: string
    registrationNumber: string
    vehicleName?: string | null
    vehicleType: string
  }
  schedules: {
    scheduleType: TransportScheduleType
    stops: DriverStop[]
  }[]
}

export type DriverActiveTrip = {
  id: string
  scheduleType: TransportScheduleType
  status: string
  startedAt: string | null
  lastGpsAt: string | null
}

export type DriverCompletedTripToday = {
  startedAt: string | null
  endedAt: string | null
}

export type DriverAssignmentResponse = {
  assignment: DriverAssignment | null
  school: { code: string; name: string; logoUrl?: string | null }
  driver: { name: string; mobile: string; profilePhotoUrl?: string | null } | null
  activeTrip: DriverActiveTrip | null
  completedTripsToday?: Partial<Record<TransportScheduleType, DriverCompletedTripToday>>
}

export type DriverStudent = {
  studentId: string
  displayName: string
  profilePhotoUrl: string | null
  classLabel: string
  sectionLabel: string
  stop: { id: string; stopName: string; sequence: number } | null
}

export type DriverPortalUser = {
  role: "driver"
  accountId: string
  entityId: string
  loginUsername: string
  displayName: string
  subtitle: string
  mustChangePassword: boolean
  schoolId: string
  schoolCode: string
  schoolName: string
  schoolLogoUrl: string | null
  profilePhotoUrl: string | null
}

export type DriverTripSummary = {
  id: string
  tripDate: string
  scheduleType: TransportScheduleType
  status: string
  startedAt: string | null
  endedAt: string | null
  lastGpsAt: string | null
  routeName: string
  routeCode: string | null
  vehicleRegistration: string
  vehicleName: string | null
  vehicleType: string
}

export type DriverTripListResponse = {
  trips: DriverTripSummary[]
  fromDate: string
  toDate: string
}

export type DriverTrackingDetail = {
  trip: {
    id: string
    status: string
    scheduleType: TransportScheduleType
    tripDate?: string
    lastGpsAt: string | null
    startedAt: string | null
    endedAt?: string | null
    vehicleRegistration: string | null
    vehicleName: string | null
    vehicleType: string | null
    routeName: string | null
    routeCode?: string | null
    stopEvents: { stopId: string; eventType: string; recordedAt: string }[]
    latestLocation: { latitude: number; longitude: number; recordedAt?: string } | null
  }
  stops: DriverStop[]
}