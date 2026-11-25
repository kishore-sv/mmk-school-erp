"use client"

import { useEffect, useState } from "react"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { api } from "@/lib/api"
import { notifyApiFailure, notifySuccess } from "@/lib/notify"

type DayRow = { dayOfWeek: number; isWorking: boolean }

const DAY_LABELS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"]

export function WorkingDaysManager() {
  const [days, setDays] = useState<DayRow[]>([])
  const [loading, setLoading] = useState(true)
  const [pending, setPending] = useState(false)

  async function load() {
    setLoading(true)
    try {
      const result = await api<{ days: DayRow[] }>("/working-days")
      setDays(result.days)
    } catch (caught) {
      notifyApiFailure(caught, "Working days could not be loaded")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void load()
  }, [])

  function toggle(dayOfWeek: number) {
    setDays((current) =>
      current.map((day) => (day.dayOfWeek === dayOfWeek ? { ...day, isWorking: !day.isWorking } : day)),
    )
  }

  async function save() {
    setPending(true)
    try {
      const result = await api<{ days: DayRow[] }>("/working-days", {
        method: "PATCH",
        body: JSON.stringify({ days }),
      })
      setDays(result.days)
      notifySuccess("Working days saved")
    } catch (caught) {
      notifyApiFailure(caught, "Working days were not saved")
    } finally {
      setPending(false)
    }
  }

  return (
    <div className="max-w-2xl">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Weekly pattern</CardTitle>
          <CardDescription>
            Choose which days the school normally operates. Holidays and exceptions are managed in the school calendar.
            Shift-specific patterns can be added when timetables support them.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {loading ? <p className="text-muted-foreground text-sm">Loading working days...</p> : null}
          {!loading
            ? days.map((day) => (
                <label key={day.dayOfWeek} className="flex items-center justify-between gap-4 rounded-lg border px-4 py-3">
                  <span className="font-medium">{DAY_LABELS[day.dayOfWeek]}</span>
                  <span className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={day.isWorking}
                      onChange={() => toggle(day.dayOfWeek)}
                      className="size-4"
                    />
                    {day.isWorking ? "Working day" : "Non-working"}
                  </span>
                </label>
              ))
            : null}
          <Button type="button" disabled={pending || loading} onClick={() => void save()}>
            {pending ? "Saving..." : "Save working days"}
          </Button>
        </CardContent>
      </Card>
    </div>
  )
}