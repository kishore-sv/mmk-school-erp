"use client"

import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { fromTimeInputValue, toTimeInputValue } from "@/lib/time"

export function Time12Field({
  id,
  label,
  value,
  onChange,
}: {
  id: string
  label: string
  value: string
  onChange: (value: string) => void
}) {
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        type="time"
        value={toTimeInputValue(value)}
        onChange={(event) => onChange(fromTimeInputValue(event.target.value))}
      />
    </div>
  )
}