import { formatTime12h } from "@/lib/time"

import type { RouteSchedule, TransportScheduleType } from "./transport-types"
import type { ApiFailure } from "@/lib/api"

const STORAGE_RE = /^([01]\d|2[0-3]):[0-5]\d$/
const DISPLAY_RE = /^(\d{1,2}):(\d{2})\s*(AM|PM)$/i

function parseArrivalTimeTo24(input: string): string | null {
  const trimmed = input.trim()
  if (STORAGE_RE.test(trimmed)) {
    return trimmed
  }
  const match = trimmed.match(DISPLAY_RE)
  if (!match) {
    return null
  }
  let hour = Number(match[1])
  const minute = match[2]
  const meridiem = match[3]!.toUpperCase()
  if (hour < 1 || hour > 12) {
    return null
  }
  if (meridiem === "AM") {
    if (hour === 12) {
      hour = 0
    }
  } else if (hour !== 12) {
    hour += 12
  }
  return `${hour.toString().padStart(2, "0")}:${minute}`
}

function minutesFromArrivalTime(input: string): number | null {
  const time24 = parseArrivalTimeTo24(input)
  if (!time24) {
    return null
  }
  const [hRaw, mRaw] = time24.split(":")
  const h = Number(hRaw)
  const m = Number(mRaw)
  if (!Number.isFinite(h) || !Number.isFinite(m)) {
    return null
  }
  return h * 60 + m
}

export type StopTimeOrderIssue = {
  sequence: number
  stopName: string
  arrivalTime: string
  previousSequence: number
  previousStopName: string
  previousArrivalTime: string
}

export function validateStopTimesInSequence(
  stops: { sequence: number; stopName: string; arrivalTime: string }[],
  allowEqualTimes: boolean,
): StopTimeOrderIssue | null {
  const ordered = [...stops].sort((a, b) => a.sequence - b.sequence)
  for (let i = 1; i < ordered.length; i++) {
    const prev = ordered[i - 1]!
    const curr = ordered[i]!
    const prevMin = minutesFromArrivalTime(prev.arrivalTime)
    const currMin = minutesFromArrivalTime(curr.arrivalTime)
    if (prevMin === null || currMin === null) {
      continue
    }
    if (allowEqualTimes ? currMin < prevMin : currMin <= prevMin) {
      return {
        sequence: curr.sequence,
        stopName: curr.stopName,
        arrivalTime: curr.arrivalTime,
        previousSequence: prev.sequence,
        previousStopName: prev.stopName,
        previousArrivalTime: prev.arrivalTime,
      }
    }
  }
  return null
}

export function formatStopTimeOrderMessage(issue: StopTimeOrderIssue): string {
  return `${issue.stopName} (stop ${issue.sequence}) is scheduled at ${formatTime12h(issue.arrivalTime)} but appears after ${issue.previousStopName} (stop ${issue.previousSequence}) at ${formatTime12h(issue.previousArrivalTime)}.`
}

export type RouteStopArrivalErrors = Partial<Record<TransportScheduleType, Partial<Record<number, string>>>>

export function validateRouteScheduleStopTimes(
  schedules: RouteSchedule[],
  allowEqualStopTimes: boolean,
): { scheduleType: TransportScheduleType; issue: StopTimeOrderIssue } | null {
  for (const schedule of schedules) {
    const issue = validateStopTimesInSequence(schedule.stops, allowEqualStopTimes)
    if (issue) {
      return { scheduleType: schedule.scheduleType, issue }
    }
  }
  return null
}

function parseStopTimeOrderApiMessage(message: string): { sequence: number; stopName: string } | null {
  const match = /^(.+?) \(stop (\d+)\) is scheduled at /i.exec(message.trim())
  if (!match) {
    return null
  }
  return { stopName: match[1]!.trim(), sequence: Number(match[2]) }
}

export function stopTimeErrorFromApiFailure(
  caught: unknown,
  schedules: RouteSchedule[],
): { scheduleType: TransportScheduleType; sequence: number; message: string } | null {
  const failure = caught as ApiFailure
  const message = failure.message?.trim()
  if (!message) {
    return null
  }
  if (failure.code !== "STOP_TIME_ORDER") {
    return null
  }
  const parsed = parseStopTimeOrderApiMessage(message)
  if (!parsed) {
    return null
  }
  for (const schedule of schedules) {
    const byName = schedule.stops.find(
      (stop) => stop.sequence === parsed.sequence && stop.stopName === parsed.stopName,
    )
    if (byName) {
      return { scheduleType: schedule.scheduleType, sequence: parsed.sequence, message }
    }
  }
  for (const schedule of schedules) {
    const bySequence = schedule.stops.find((stop) => stop.sequence === parsed.sequence)
    if (bySequence) {
      return { scheduleType: schedule.scheduleType, sequence: parsed.sequence, message }
    }
  }
  return null
}

export function arrivalErrorsFromIssue(
  scheduleType: TransportScheduleType,
  issue: StopTimeOrderIssue,
): RouteStopArrivalErrors {
  return {
    [scheduleType]: {
      [issue.sequence]: formatStopTimeOrderMessage(issue),
    },
  }
}