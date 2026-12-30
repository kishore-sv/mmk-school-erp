"use client"

import { useState, type KeyboardEvent } from "react"
import { IconX } from "@tabler/icons-react"

import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function parseAddresses(raw: string): string[] {
  return raw
    .split(/[,;\s]+/)
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean)
}

type Props = {
  id?: string
  label: string
  values: string[]
  onChange: (next: string[]) => void
  placeholder?: string
  hideLabel?: boolean
  className?: string
}

export function EmailAddressChips({
  id,
  label,
  values,
  onChange,
  placeholder,
  hideLabel,
  className,
}: Props) {
  const [draft, setDraft] = useState("")
  const [error, setError] = useState<string | null>(null)

  function addAddresses(candidates: string[]) {
    const next = [...values]
    for (const entry of candidates) {
      if (!EMAIL_RE.test(entry)) {
        setError(`"${entry}" is not a valid email address.`)
        return
      }
      if (!next.includes(entry)) {
        next.push(entry)
      }
    }
    setError(null)
    onChange(next)
    setDraft("")
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Enter" || event.key === ",") {
      event.preventDefault()
      const parsed = parseAddresses(draft)
      if (parsed.length) {
        addAddresses(parsed)
      }
    }
  }

  function onPaste(text: string) {
    const parsed = parseAddresses(text)
    if (parsed.length) {
      addAddresses(parsed)
    }
  }

  return (
    <div className={cn(hideLabel ? "min-w-0 flex-1" : "space-y-2", className)}>
      {hideLabel ? null : (
        <label className="text-sm font-medium" htmlFor={id}>
          {label}
        </label>
      )}
      <div
        className={cn(
          "border-input bg-background flex min-h-9 flex-wrap gap-2 px-2 py-1",
          hideLabel ? "min-w-0 flex-1 border-0 shadow-none" : "rounded-md border px-3 py-2 min-h-11",
        )}
      >
        {values.map((email) => (
          <Badge key={email} variant="secondary" className="gap-1 pr-1">
            {email}
            <button
              type="button"
              className="hover:bg-muted rounded p-0.5"
              aria-label={`Remove ${email}`}
              onClick={() => onChange(values.filter((v) => v !== email))}
            >
              <IconX className="size-3.5" />
            </button>
          </Badge>
        ))}
        <Input
          id={id}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={onKeyDown}
          onBlur={() => {
            const parsed = parseAddresses(draft)
            if (parsed.length) {
              addAddresses(parsed)
            }
          }}
          onPaste={(e) => {
            const text = e.clipboardData.getData("text")
            if (text.includes(",") || text.includes(";")) {
              e.preventDefault()
              onPaste(text)
            }
          }}
          placeholder={values.length === 0 ? placeholder : "Add email…"}
          className="h-8 min-w-[180px] flex-1 border-0 px-0 shadow-none focus-visible:ring-0"
        />
      </div>
      {error ? <p className="text-destructive text-sm">{error}</p> : null}
    </div>
  )
}