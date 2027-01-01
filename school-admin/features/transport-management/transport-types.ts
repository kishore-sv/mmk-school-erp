export type TransportVehicleType = "bus" | "mini_bus" | "van" | "other"
export type TransportStatus = "active" | "inactive" | "archived"
export type TransportScheduleType = "morning_pickup" | "afternoon_drop"

export type VehicleListItem = {
  id: string
  registrationNumber: string
  vehicleName: string | null
  vehicleType: TransportVehicleType
  seatingCapacity: number
  description: string | null
  status: TransportStatus
  assignedRoute: {
    id: string
    routeName: string
    routeCode: string
    status: string
  } | null
}

export type RouteListItem = {
  id: string
  routeCode: string
  routeName: string
  status: TransportStatus
  driverName: string | null
  driverMobile: string | null
  vehicleRegistration: string | null
  vehicleId: string | null
  stopCount: number
  scheduleSummary: string
}

export type RouteStop = {
  id?: string
  stopName: string
  arrivalTime: string
  arrivalTimeDisplay?: string
  sequence: number
  landmark?: string | null
  latitude?: number | null
  longitude?: number | null
}

export type DriverPortalSummary = {
  loginUsername: string
  status: string
  mustChangePassword: boolean
  lastLoginAt: string | null
} | null

export type RouteSchedule = {
  id?: string
  scheduleType: TransportScheduleType
  stops: RouteStop[]
}

export type RouteDetail = {
  id: string
  routeCode: string
  routeName: string
  description: string | null
  status: TransportStatus
  driverName: string | null
  driverMobile: string | null
  driverPhotoUrl: string | null
  driverId: string | null
  driverPortal: DriverPortalSummary
  vehicle: {
    id: string
    registrationNumber: string
    vehicleName: string | null
    vehicleType: TransportVehicleType
    seatingCapacity: number
    status: TransportStatus
  } | null
  schedules: RouteSchedule[]
  stopCount: number
  scheduleSummary: string
}

export type PaginationMeta = {
  page: number
  pageSize: number
  total: number
  totalPages: number
}