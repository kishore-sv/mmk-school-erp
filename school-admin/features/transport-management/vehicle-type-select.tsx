"use client"

import * as React from "react"
import { IconCheck, IconSelector } from "@tabler/icons-react"
import { cn } from "cn"

import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"

import type { TransportVehicleType } from "./transport-types"

const vehicleTypeLabel: Record<TransportVehicleType, string> = {
  bus: "Bus",
  mini_bus: "Mini bus",
  van: "Van",
  other: "Other",
}

function illustrationSrc(type: TransportVehicleType): string {
  switch (type) {
    case "mini_bus":
      return "/illustrations/mini-bus.svg"
    case "van":
      return "/illustrations/van.svg"
    case "bus":
    case "other":
    default:
      return "/illustrations/bus.svg"
  }
}

const OPTIONS: TransportVehicleType[] = ["bus", "mini_bus", "van", "other"]

function VehicleTypeIllustration({
  type,
  className,
}: {
  type: TransportVehicleType
  className?: string
}) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={illustrationSrc(type)}
      alt=""
      aria-hidden
      className={cn("size-8 shrink-0 object-contain", className)}
    />
  )
}

export function VehicleTypeSelect({
  value,
  onChange,
  disabled,
  id,
}: {
  value: TransportVehicleType
  onChange: (value: TransportVehicleType) => void
  disabled?: boolean
  id?: string
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            id={id}
            type="button"
            variant="outline"
            disabled={disabled}
            className="h-9 w-full justify-between px-2.5 font-normal"
          />
        }
      >
        <span className="flex min-w-0 items-center gap-2">
          <VehicleTypeIllustration type={value} />
          <span className="truncate">{vehicleTypeLabel[value]}</span>
        </span>
        <IconSelector className="text-muted-foreground size-4 shrink-0" aria-hidden />
      </DropdownMenuTrigger>
      <DropdownMenuContent className="w-[var(--anchor-width)] min-w-[12rem]" align="start">
        {OPTIONS.map((option) => (
          <DropdownMenuItem
            key={option}
            onClick={() => onChange(option)}
            className="flex items-center gap-2"
          >
            <VehicleTypeIllustration type={option} className="size-7" />
            <span className="flex-1">{vehicleTypeLabel[option]}</span>
            {value === option ? <IconCheck className="size-4 opacity-70" aria-hidden /> : null}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}