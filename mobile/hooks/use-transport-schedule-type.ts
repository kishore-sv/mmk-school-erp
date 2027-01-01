import { useCallback, useState } from "react"

import type { TransportTrackingScheduleType } from "../lib/transport-tracking-copy"

let persistedTransportScheduleType: TransportTrackingScheduleType = "morning_pickup"

export function useTransportScheduleType() {
  const [scheduleType, setScheduleTypeState] = useState<TransportTrackingScheduleType>(
    () => persistedTransportScheduleType,
  )

  const setScheduleType = useCallback((value: TransportTrackingScheduleType) => {
    persistedTransportScheduleType = value
    setScheduleTypeState(value)
  }, [])

  return { scheduleType, setScheduleType }
}