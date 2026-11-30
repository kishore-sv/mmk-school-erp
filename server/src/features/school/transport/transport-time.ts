const STORAGE_RE = /^([01]\d|2[0-3]):[0-5]\d$/
const DISPLAY_RE = /^(\d{1,2}):(\d{2})\s*(AM|PM)$/i

export function parseArrivalTimeTo24(input: string): string | null {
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

export function minutesFromArrivalTime(input: string): number | null {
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

export function formatArrivalTime12(time24: string): string {
  const [hourRaw, minute] = time24.split(":")
  const hour = Number(hourRaw)
  const suffix = hour >= 12 ? "PM" : "AM"
  const hour12 = hour % 12 === 0 ? 12 : hour % 12
  return `${hour12}:${minute} ${suffix}`
}

export function normalizeArrivalTimeForStorage(input: string): string {
  const parsed = parseArrivalTimeTo24(input)
  if (!parsed) {
    return input.trim()
  }
  return parsed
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

export type ScheduleWindow = { startMinutes: number; endMinutes: number }

export function scheduleWindowFromStops(stops: { arrivalTime: string }[]): ScheduleWindow | null {
  if (stops.length === 0) {
    return null
  }
  const minutes = stops.map((s) => minutesFromArrivalTime(s.arrivalTime)).filter((v): v is number => v !== null)
  if (minutes.length === 0) {
    return null
  }
  return { startMinutes: Math.min(...minutes), endMinutes: Math.max(...minutes) }
}

export function scheduleWindowsOverlap(a: ScheduleWindow, b: ScheduleWindow): boolean {
  return a.startMinutes < b.endMinutes && b.startMinutes < a.endMinutes
}