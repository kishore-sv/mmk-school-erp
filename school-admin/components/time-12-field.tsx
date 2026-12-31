"use client"

import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { fromTimeInputValue, toTimeInputValue } from "@/lib/time"

export function Time12Field({
  id,
  label,
  value,
  onChange,
  error,
  disabled,
}: {
  id: string
  label: string
  value: string
  onChange: (value: string) => void
  error?: string | null
  disabled?: boolean
}) {
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        type="time"
        disabled={disabled}
        aria-invalid={error ? true : undefined}
        className={error ? "border-destructive" : undefined}
        value={toTimeInputValue(value)}
        onChange={(event) => onChange(fromTimeInputValue(event.target.value))}
      />
      {error ? <p className="text-destructive text-xs leading-snug">{error}</p> : null}
    </div>
  )
}