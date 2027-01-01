export type RouteTimelineStop = {
  id?: string
  sequence: number
  stopName: string
  arrivalTime: string
  arrivalTimeDisplay: string
  landmark: string | null
}

export type AssignedStopRef = {
  stopName: string
  arrivalTime: string
  arrivalTimeDisplay: string
} | null

export function displayStopTime(stop: { arrivalTimeDisplay: string; arrivalTime: string }) {
  return stop.arrivalTimeDisplay?.trim() || stop.arrivalTime
}

export function stopsMatchScheduleStop(
  scheduleStop: RouteTimelineStop,
  assigned: { stopName: string; arrivalTime: string; arrivalTimeDisplay: string },
) {
  if (scheduleStop.stopName !== assigned.stopName) return false
  const assignedDisplay = assigned.arrivalTimeDisplay?.trim() || assigned.arrivalTime
  const scheduleDisplay = scheduleStop.arrivalTimeDisplay?.trim() || scheduleStop.arrivalTime
  return scheduleDisplay === assignedDisplay || scheduleStop.arrivalTime === assigned.arrivalTime
}

export function findAssignedStopIndex(stops: RouteTimelineStop[], assigned: AssignedStopRef) {
  if (!assigned) return null
  const exact = stops.findIndex((stop) => stopsMatchScheduleStop(stop, assigned))
  if (exact >= 0) return exact
  const byName = stops.findIndex((stop) => stop.stopName === assigned.stopName)
  return byName >= 0 ? byName : null
}