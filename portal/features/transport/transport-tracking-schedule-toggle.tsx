"use client"

import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"

import type { TransportTrackingScheduleType } from "@/features/transport/transport-tracking-copy"

export function TransportTrackingScheduleToggle({
  scheduleType,
  onScheduleTypeChange,
}: {
  scheduleType: TransportTrackingScheduleType
  onScheduleTypeChange: (value: TransportTrackingScheduleType) => void
}) {
  return (
    <Tabs
      value={scheduleType}
      onValueChange={(value) => onScheduleTypeChange(value as TransportTrackingScheduleType)}
      className="min-w-0 gap-0"
    >
      <TabsList className="h-auto w-fit justify-start">
        <TabsTrigger value="morning_pickup">Morning pickup</TabsTrigger>
        <TabsTrigger value="afternoon_drop">Afternoon drop</TabsTrigger>
      </TabsList>
    </Tabs>
  )
}