"use client"

import { useEffect, useState } from "react"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import { api } from "@/lib/api"
import { notifyApiFailure, notifySuccess } from "@/lib/notify"

type Settings = {
  showLogo: boolean
  showAddress: boolean
  showClassTeacherRemarks: boolean
  showPrincipalRemarks: boolean
  showGrade: boolean
  showPercentage: boolean
  showRank: boolean
}

const toggles: Array<{ key: keyof Settings; label: string }> = [
  { key: "showLogo", label: "Show school logo" },
  { key: "showAddress", label: "Show school address and contact" },
  { key: "showClassTeacherRemarks", label: "Show class teacher remarks" },
  { key: "showPrincipalRemarks", label: "Show principal remarks" },
  { key: "showGrade", label: "Show grade" },
  { key: "showPercentage", label: "Show percentage" },
  { key: "showRank", label: "Show rank (only if school policy enables it)" },
]

export function ReportCardSettingsTab() {
  const [settings, setSettings] = useState<Settings | null>(null)
  const [pending, setPending] = useState(false)

  useEffect(() => {
    void api<{ settings: Settings }>("/examination/report-cards/settings")
      .then((res) => setSettings(res.settings))
      .catch((error) => notifyApiFailure(error, "Settings could not be loaded."))
  }, [])

  async function save() {
    if (!settings) {
      return
    }
    setPending(true)
    try {
      const res = await api<{ settings: Settings }>("/examination/report-cards/settings", {
        method: "PATCH",
        body: JSON.stringify(settings),
      })
      setSettings(res.settings)
      notifySuccess("Report card settings saved.")
    } catch (error) {
      notifyApiFailure(error, "Settings could not be saved.")
    } finally {
      setPending(false)
    }
  }

  if (!settings) {
    return <p className="text-muted-foreground text-sm">Loading settings...</p>
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Presentation</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {toggles.map((toggle) => (
          <label key={toggle.key} className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={settings[toggle.key]}
              onChange={(event) =>
                setSettings((current) => (current ? { ...current, [toggle.key]: event.target.checked } : current))
              }
            />
            <Label className="font-normal">{toggle.label}</Label>
          </label>
        ))}
        <Button type="button" onClick={() => void save()} disabled={pending}>
          Save settings
        </Button>
      </CardContent>
    </Card>
  )
}