"use client"

import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { cn } from "@/lib/utils"

import {
  colorForNativePicker,
  isHexColor,
  WEBSITE_THEME_PRESETS,
  type WebsiteThemePreset,
} from "./website-theme-presets"

const THEME_KEYS = ["primary", "secondary", "accent", "muted"] as const

type ThemeRecord = Record<string, string | undefined>

export function WebsiteThemeColorsEditor({
  theme,
  onApplyPreset,
  onChangeField,
}: {
  theme: ThemeRecord
  onApplyPreset: (preset: WebsiteThemePreset) => void
  onChangeField: (key: (typeof THEME_KEYS)[number], value: string) => void
}) {
  const activePresetId = matchPresetId(theme)

  return (
    <div className="space-y-5">
      <div className="space-y-2">
        <Label className="text-muted-foreground text-xs font-medium tracking-wide uppercase">Colour palettes</Label>
        <div className="flex flex-wrap gap-2">
          {WEBSITE_THEME_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              title={preset.name}
              onClick={() => onApplyPreset(preset)}
              className={cn(
                "flex flex-col items-center gap-1 rounded-lg border p-2 transition-colors hover:bg-muted/50",
                activePresetId === preset.id && "border-primary ring-2 ring-primary/30",
              )}
            >
              <span
                className="size-9 rounded-md border border-black/10 shadow-inner"
                style={{ background: preset.preview }}
                aria-hidden
              />
              <span className="max-w-[4.5rem] text-center text-[10px] leading-tight font-medium">{preset.name}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-3">
        <Label className="text-muted-foreground text-xs font-medium tracking-wide uppercase">Custom colours</Label>
        {THEME_KEYS.map((key) => (
          <ThemeColorRow
            key={key}
            label={key}
            value={theme[key] ?? ""}
            onChange={(value) => onChangeField(key, value)}
          />
        ))}
        <p className="text-muted-foreground text-xs">
          Use the colour box for quick picks (saved as hex), or edit the oklch / hex value manually for fine control.
        </p>
      </div>
    </div>
  )
}

function ThemeColorRow({
  label,
  value,
  onChange,
}: {
  label: string
  value: string
  onChange: (value: string) => void
}) {
  const pickerValue = colorForNativePicker(value)
  const showCssHint = value.trim() && !isHexColor(value)

  return (
    <div className="space-y-1">
      <Label className="capitalize">{label}</Label>
      <div className="flex items-center gap-2">
        <label className="relative size-10 shrink-0 cursor-pointer overflow-hidden rounded-md border shadow-inner">
          <span className="absolute inset-0" style={{ background: value || "transparent" }} aria-hidden />
          <input
            type="color"
            value={pickerValue}
            onChange={(event) => onChange(event.target.value)}
            className="absolute inset-0 size-full cursor-pointer opacity-0"
            aria-label={`Pick ${label} colour`}
          />
        </label>
        <Input
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder="oklch(0.45 0.12 250) or #c62828"
          className="font-mono text-xs"
        />
      </div>
      {showCssHint ? (
        <p className="text-muted-foreground text-[11px]">Preview uses your CSS value; colour box adjusts hex colours only.</p>
      ) : null}
    </div>
  )
}

function matchPresetId(theme: ThemeRecord): string | null {
  for (const preset of WEBSITE_THEME_PRESETS) {
    if (THEME_KEYS.every((key) => (theme[key] ?? "") === preset.theme[key])) {
      return preset.id
    }
  }
  return null
}