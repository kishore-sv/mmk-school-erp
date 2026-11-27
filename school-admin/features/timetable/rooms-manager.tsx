"use client"

import { useEffect, useState } from "react"

import { ConfirmDialog } from "@/components/confirm-dialog"
import { ListEmptyState } from "@/components/list-empty-state"
import { StatusBadge } from "@/components/status-badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { api } from "@/lib/api"
import { notifyApiFailure, notifySuccess } from "@/lib/notify"
import { formatTimetableApiError, TimetableInlineError } from "./timetable-inline-error"

type Room = {
  id: string
  name: string
  code: string
  capacity: number | null
  roomType: string | null
  status: string
}

const empty = { name: "", code: "", capacity: "", roomType: "" }

export function RoomsManager() {
  const [rooms, setRooms] = useState<Room[]>([])
  const [loading, setLoading] = useState(true)
  const [pending, setPending] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [archiveId, setArchiveId] = useState<string | null>(null)
  const [form, setForm] = useState(empty)
  const [formError, setFormError] = useState<string | null>(null)
  const [listError, setListError] = useState<string | null>(null)

  async function load() {
    setLoading(true)
    try {
      const result = await api<{ rooms: Room[] }>("/timetable/rooms")
      setRooms(result.rooms)
    } catch (caught) {
      notifyApiFailure(caught, "Rooms could not be loaded")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void load()
  }, [])

  function reset() {
    setEditingId(null)
    setForm(empty)
    setFormError(null)
  }

  useEffect(() => {
    setFormError(null)
  }, [form])

  function beginEdit(room: Room) {
    setEditingId(room.id)
    setForm({
      name: room.name,
      code: room.code,
      capacity: room.capacity ? String(room.capacity) : "",
      roomType: room.roomType ?? "",
    })
  }

  async function save(event: React.FormEvent) {
    event.preventDefault()
    setPending(true)
    setFormError(null)
    const body = {
      name: form.name.trim(),
      code: form.code.trim(),
      capacity: form.capacity.trim() ? Number(form.capacity) : undefined,
      roomType: form.roomType.trim() || undefined,
    }
    try {
      if (editingId) {
        await api(`/timetable/rooms/${editingId}`, { method: "PATCH", body: JSON.stringify(body) })
        notifySuccess("Room updated")
      } else {
        await api("/timetable/rooms", { method: "POST", body: JSON.stringify(body) })
        notifySuccess("Room created")
      }
      reset()
      await load()
    } catch (caught) {
      setFormError(formatTimetableApiError(caught))
    } finally {
      setPending(false)
    }
  }

  async function confirmArchive() {
    if (!archiveId) {
      return
    }
    setPending(true)
    setListError(null)
    try {
      await api(`/timetable/rooms/${archiveId}/archive`, { method: "POST" })
      notifySuccess("Room archived")
      setArchiveId(null)
      if (editingId === archiveId) {
        reset()
      }
      await load()
    } catch (caught) {
      setListError(formatTimetableApiError(caught))
    } finally {
      setPending(false)
    }
  }

  return (
    <div className="flex max-w-3xl flex-col gap-6">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">{editingId ? "Edit room" : "Add room"}</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          <TimetableInlineError message={formError} />
          <form className="grid gap-3 sm:grid-cols-2" onSubmit={save}>
            <Label className="flex flex-col gap-1 text-sm">
              <span>
                Name<span className="text-destructive ml-0.5" aria-hidden>*</span>
              </span>
              <Input value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} required />
            </Label>
            <Label className="flex flex-col gap-1 text-sm">
              <span>
                Code<span className="text-destructive ml-0.5" aria-hidden>*</span>
              </span>
              <Input value={form.code} onChange={(event) => setForm({ ...form, code: event.target.value })} required />
            </Label>
            <Label className="flex flex-col gap-1 text-sm">
              Capacity
              <Input type="number" min={1} value={form.capacity} onChange={(event) => setForm({ ...form, capacity: event.target.value })} />
            </Label>
            <Label className="flex flex-col gap-1 text-sm">
              Room type
              <Input value={form.roomType} onChange={(event) => setForm({ ...form, roomType: event.target.value })} placeholder="Classroom, lab, hall" />
            </Label>
            <div className="flex gap-2 sm:col-span-2">
              <Button type="submit" disabled={pending}>
                {editingId ? "Save room" : "Add room"}
              </Button>
              {editingId ? (
                <Button type="button" variant="outline" onClick={reset}>
                  Cancel
                </Button>
              ) : null}
            </div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Classrooms</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          <TimetableInlineError message={listError} />
          {loading ? <p className="text-muted-foreground text-sm">Loading rooms...</p> : null}
          {!loading && rooms.length === 0 ? (
            <ListEmptyState
              title="No classrooms yet"
              description="Add rooms using the form above. They appear when you schedule classes on the timetable."
              illustrationSrc="/illustrations/classes_empty.png"
              size="md"
            />
          ) : null}
          {!loading && rooms.length > 0 ? (
          <ul className="divide-y rounded-lg border">
            {rooms.map((room) => (
              <li key={room.id} className="flex flex-col gap-2 p-3 text-sm sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="font-medium">
                    {room.name} <span className="text-muted-foreground">({room.code})</span>
                  </p>
                  {room.roomType || room.capacity ? (
                    <p className="text-muted-foreground text-xs">
                      {[room.roomType, room.capacity ? `Capacity ${room.capacity}` : null].filter(Boolean).join(" · ")}
                    </p>
                  ) : null}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge value={room.status} />
                  <Button size="sm" variant="outline" onClick={() => beginEdit(room)}>
                    Edit
                  </Button>
                  {room.status === "active" ? (
                    <Button size="sm" variant="destructive" onClick={() => setArchiveId(room.id)}>
                      Archive
                    </Button>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
          ) : null}
        </CardContent>
      </Card>

      <ConfirmDialog
        open={archiveId !== null}
        onOpenChange={(open) => !open && !pending && setArchiveId(null)}
        title="Archive room?"
        description="Scheduled classes must be reassigned before this room can be archived."
        confirmLabel="Archive room"
        pending={pending}
        onConfirm={() => void confirmArchive()}
      />
    </div>
  )
}