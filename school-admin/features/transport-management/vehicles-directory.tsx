"use client"

import { useCallback, useEffect, useState } from "react"

import { ConfirmDialog } from "@/components/confirm-dialog"
import { ListEmptyState } from "@/components/list-empty-state"
import { StatusBadge } from "@/components/status-badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { api } from "@/lib/api"
import { notifyApiFailure, notifySuccess } from "@/lib/notify"
import { IconPlus } from "@tabler/icons-react"

import { formatTransportApiError } from "./transport-api-error"
import type { PaginationMeta, TransportVehicleType, VehicleListItem } from "./transport-types"

const vehicleTypeLabel: Record<TransportVehicleType, string> = {
  bus: "Bus",
  mini_bus: "Mini bus",
  van: "Van",
  other: "Other",
}

type VehicleForm = {
  registrationNumber: string
  vehicleName: string
  vehicleType: TransportVehicleType
  seatingCapacity: string
  description: string
  status: "active" | "inactive"
}

const emptyForm = (): VehicleForm => ({
  registrationNumber: "",
  vehicleName: "",
  vehicleType: "bus",
  seatingCapacity: "",
  description: "",
  status: "active",
})

export function VehiclesDirectory() {
  const [vehicles, setVehicles] = useState<VehicleListItem[]>([])
  const [pagination, setPagination] = useState<PaginationMeta>({ page: 1, pageSize: 20, total: 0, totalPages: 1 })
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [search, setSearch] = useState("")
  const [debouncedSearch, setDebouncedSearch] = useState("")
  const [vehicleType, setVehicleType] = useState("")
  const [status, setStatus] = useState("active")
  const [assignment, setAssignment] = useState("any")
  const [page, setPage] = useState(1)
  const [sheetOpen, setSheetOpen] = useState(false)
  const [detailId, setDetailId] = useState<string | null>(null)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [form, setForm] = useState<VehicleForm>(emptyForm())
  const [formError, setFormError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)
  const [archiveId, setArchiveId] = useState<string | null>(null)

  useEffect(() => {
    const handle = window.setTimeout(() => setDebouncedSearch(search.trim()), 350)
    return () => window.clearTimeout(handle)
  }, [search])

  useEffect(() => {
    setPage(1)
  }, [debouncedSearch, vehicleType, status, assignment])

  const load = useCallback(async () => {
    setLoading(true)
    setLoadError(null)
    try {
      const params = new URLSearchParams()
      params.set("page", String(page))
      params.set("pageSize", "20")
      if (debouncedSearch) params.set("q", debouncedSearch)
      if (vehicleType) params.set("vehicleType", vehicleType)
      if (status) params.set("status", status)
      if (assignment !== "any") params.set("assignment", assignment)
      const result = await api<{ vehicles: VehicleListItem[]; pagination: PaginationMeta }>(
        `/transport/vehicles?${params.toString()}`,
      )
      setVehicles(result.vehicles)
      setPagination(result.pagination)
    } catch (caught) {
      setLoadError(formatTransportApiError(caught))
      notifyApiFailure(caught, "Vehicles could not be loaded")
    } finally {
      setLoading(false)
    }
  }, [page, debouncedSearch, vehicleType, status, assignment])

  useEffect(() => {
    void load()
  }, [load])

  function openCreate() {
    setEditingId(null)
    setDetailId(null)
    setForm(emptyForm())
    setFormError(null)
    setSheetOpen(true)
  }

  async function openView(id: string) {
    setDetailId(id)
    setEditingId(null)
    setFormError(null)
    try {
      const result = await api<{ vehicle: VehicleListItem & { description: string | null } }>(`/transport/vehicles/${id}`)
      const v = result.vehicle
      setForm({
        registrationNumber: v.registrationNumber,
        vehicleName: v.vehicleName ?? "",
        vehicleType: v.vehicleType,
        seatingCapacity: String(v.seatingCapacity),
        description: v.description ?? "",
        status: v.status === "inactive" ? "inactive" : "active",
      })
      setSheetOpen(true)
    } catch (caught) {
      notifyApiFailure(caught, "Vehicle could not be loaded")
    }
  }

  function openEdit(vehicle: VehicleListItem) {
    setDetailId(null)
    setEditingId(vehicle.id)
    void openView(vehicle.id)
    setEditingId(vehicle.id)
  }

  async function save(event: React.FormEvent) {
    event.preventDefault()
    setPending(true)
    setFormError(null)
    const body = {
      registrationNumber: form.registrationNumber.trim(),
      vehicleName: form.vehicleName.trim() || undefined,
      vehicleType: form.vehicleType,
      seatingCapacity: Number(form.seatingCapacity),
      description: form.description.trim() || undefined,
      status: form.status,
    }
    try {
      if (editingId) {
        await api(`/transport/vehicles/${editingId}`, { method: "PATCH", body: JSON.stringify(body) })
        notifySuccess("Vehicle updated")
      } else {
        await api("/transport/vehicles", { method: "POST", body: JSON.stringify(body) })
        notifySuccess("Vehicle added")
      }
      setSheetOpen(false)
      await load()
    } catch (caught) {
      setFormError(formatTransportApiError(caught))
    } finally {
      setPending(false)
    }
  }

  async function confirmArchive() {
    if (!archiveId) return
    setPending(true)
    try {
      await api(`/transport/vehicles/${archiveId}/archive`, { method: "POST", body: "{}" })
      notifySuccess("Vehicle archived")
      setArchiveId(null)
      await load()
    } catch (caught) {
      notifyApiFailure(caught, "Vehicle was not archived")
    } finally {
      setPending(false)
    }
  }

  const archiveTarget = vehicles.find((v) => v.id === archiveId)
  const readOnly = detailId !== null && editingId === null

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h2 className="font-heading text-xl font-semibold tracking-tight">Vehicles</h2>
        <Button type="button" onClick={openCreate}>
          <IconPlus data-icon="inline-start" />
          Add vehicle
        </Button>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <FilterField label="Search">
          <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Registration or name" />
        </FilterField>
        <FilterField label="Type">
          <select
            className="border-input bg-background h-9 w-full rounded-md border px-3 text-sm"
            value={vehicleType}
            onChange={(e) => setVehicleType(e.target.value)}
          >
            <option value="">All types</option>
            {Object.entries(vehicleTypeLabel).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </FilterField>
        <FilterField label="Status">
          <select
            className="border-input bg-background h-9 w-full rounded-md border px-3 text-sm"
            value={status}
            onChange={(e) => setStatus(e.target.value)}
          >
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
            <option value="archived">Archived</option>
          </select>
        </FilterField>
        <FilterField label="Route assignment">
          <select
            className="border-input bg-background h-9 w-full rounded-md border px-3 text-sm"
            value={assignment}
            onChange={(e) => setAssignment(e.target.value)}
          >
            <option value="any">Any</option>
            <option value="assigned">Assigned</option>
            <option value="unassigned">Unassigned</option>
          </select>
        </FilterField>
      </div>

      {loadError ? (
        <div className="flex flex-wrap items-center gap-3 text-sm">
          <p className="text-destructive">{loadError}</p>
          <Button size="sm" variant="outline" onClick={() => void load()}>
            Retry
          </Button>
        </div>
      ) : null}

      {loading ? <p className="text-muted-foreground text-sm">Loading vehicles…</p> : null}

      {!loading && vehicles.length === 0 ? (
        <ListEmptyState
          title="No vehicles yet"
          description="Register school buses and vans here before assigning them to routes."
          illustrationSrc="/illustrations/classes_empty.png"
          size="md"
        />
      ) : null}

      {!loading && vehicles.length > 0 ? (
        <>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Registration</TableHead>
                <TableHead>Name</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Capacity</TableHead>
                <TableHead>Assigned route</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {vehicles.map((vehicle) => (
                <TableRow key={vehicle.id}>
                  <TableCell className="font-medium">{vehicle.registrationNumber}</TableCell>
                  <TableCell>{vehicle.vehicleName ?? "—"}</TableCell>
                  <TableCell>{vehicleTypeLabel[vehicle.vehicleType]}</TableCell>
                  <TableCell>{vehicle.seatingCapacity}</TableCell>
                  <TableCell>
                    {vehicle.assignedRoute ? (
                      <span>
                        {vehicle.assignedRoute.routeName}
                        <span className="text-muted-foreground ml-1 text-xs">({vehicle.assignedRoute.routeCode})</span>
                      </span>
                    ) : (
                      "—"
                    )}
                  </TableCell>
                  <TableCell>
                    <StatusBadge value={vehicle.status} />
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-2">
                      <Button variant="outline" size="sm" onClick={() => void openView(vehicle.id)}>
                        View
                      </Button>
                      {vehicle.status !== "archived" ? (
                        <>
                          <Button variant="outline" size="sm" onClick={() => openEdit(vehicle)}>
                            Edit
                          </Button>
                          <Button variant="ghost" size="sm" onClick={() => setArchiveId(vehicle.id)}>
                            Archive
                          </Button>
                        </>
                      ) : null}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          {pagination.totalPages > 1 ? (
            <Pagination>
              <PaginationContent>
                <PaginationItem>
                  <PaginationPrevious
                    href="#"
                    onClick={(e) => {
                      e.preventDefault()
                      setPage((p) => Math.max(1, p - 1))
                    }}
                  />
                </PaginationItem>
                <PaginationItem>
                  <span className="text-muted-foreground px-2 text-sm">
                    Page {pagination.page} of {pagination.totalPages}
                  </span>
                </PaginationItem>
                <PaginationItem>
                  <PaginationNext
                    href="#"
                    onClick={(e) => {
                      e.preventDefault()
                      setPage((p) => Math.min(pagination.totalPages, p + 1))
                    }}
                  />
                </PaginationItem>
              </PaginationContent>
            </Pagination>
          ) : null}
        </>
      ) : null}

      <Sheet
        open={sheetOpen}
        onOpenChange={(open) => {
          setSheetOpen(open)
          if (!open) {
            setDetailId(null)
            setEditingId(null)
          }
        }}
      >
        <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-lg">
          <SheetHeader>
            <SheetTitle>{readOnly ? "Vehicle details" : editingId ? "Edit vehicle" : "Add vehicle"}</SheetTitle>
            <SheetDescription>Registration numbers must be unique within the school.</SheetDescription>
          </SheetHeader>
          {formError ? <p className="text-destructive px-4 text-sm">{formError}</p> : null}
          <form className="flex flex-col gap-4 px-4 py-4" onSubmit={(e) => void save(e)}>
            <Field
              label="Registration number"
              value={form.registrationNumber}
              onChange={(v) => setForm((c) => ({ ...c, registrationNumber: v }))}
              required
              disabled={readOnly}
            />
            <Field
              label="Vehicle name"
              value={form.vehicleName}
              onChange={(v) => setForm((c) => ({ ...c, vehicleName: v }))}
              disabled={readOnly}
              placeholder="School Bus 01"
            />
            <div className="flex flex-col gap-2">
              <Label>Type</Label>
              <select
                className="border-input bg-background h-9 w-full rounded-md border px-3 text-sm"
                value={form.vehicleType}
                disabled={readOnly}
                onChange={(e) => setForm((c) => ({ ...c, vehicleType: e.target.value as TransportVehicleType }))}
              >
                {Object.entries(vehicleTypeLabel).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
            <Field
              label="Seating capacity"
              value={form.seatingCapacity}
              onChange={(v) => setForm((c) => ({ ...c, seatingCapacity: v }))}
              required
              disabled={readOnly}
              type="number"
            />
            <TextAreaField
              label="Description"
              value={form.description}
              disabled={readOnly}
              onChange={(v) => setForm((c) => ({ ...c, description: v }))}
            />
            <div className="flex flex-col gap-2">
              <Label>Status</Label>
              <select
                className="border-input bg-background h-9 w-full rounded-md border px-3 text-sm"
                value={form.status}
                disabled={readOnly}
                onChange={(e) => setForm((c) => ({ ...c, status: e.target.value as "active" | "inactive" }))}
              >
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </select>
            </div>
            <SheetFooter className="px-0">
              {readOnly ? (
                <Button
                  type="button"
                  onClick={() => {
                    if (detailId) setEditingId(detailId)
                  }}
                >
                  Edit
                </Button>
              ) : (
                <>
                  <Button type="button" variant="outline" onClick={() => setSheetOpen(false)}>
                    Cancel
                  </Button>
                  <Button type="submit" disabled={pending}>
                    {pending ? "Saving…" : editingId ? "Save changes" : "Create vehicle"}
                  </Button>
                </>
              )}
            </SheetFooter>
          </form>
        </SheetContent>
      </Sheet>

      <ConfirmDialog
        open={archiveId !== null}
        onOpenChange={(open) => !open && setArchiveId(null)}
        title="Archive vehicle?"
        description={
          archiveTarget?.assignedRoute
            ? `${archiveTarget.registrationNumber} is assigned to ${archiveTarget.assignedRoute.routeName}. Update that route first, or archive only after reassigning.`
            : archiveTarget
              ? `${archiveTarget.registrationNumber} will be archived and hidden from new assignments.`
              : "This vehicle will be archived."
        }
        confirmLabel="Archive"
        pending={pending}
        onConfirm={confirmArchive}
      />
    </div>
  )
}

function FilterField({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-2">
      <Label className="text-xs">{label}</Label>
      {children}
    </div>
  )
}

function Field({
  label,
  value,
  onChange,
  required,
  disabled,
  placeholder,
  type = "text",
}: {
  label: string
  value: string
  onChange: (value: string) => void
  required?: boolean
  disabled?: boolean
  placeholder?: string
  type?: string
}) {
  const id = `vehicle-${label.replace(/\s+/g, "-").toLowerCase()}`
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        type={type}
        min={type === "number" ? 1 : undefined}
        value={value}
        required={required}
        disabled={disabled}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value)}
      />
    </div>
  )
}

function TextAreaField({
  label,
  value,
  onChange,
  disabled,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  disabled?: boolean
}) {
  return (
    <div className="flex flex-col gap-2">
      <Label>{label}</Label>
      <textarea
        className="border-input bg-background min-h-20 w-full rounded-md border px-3 py-2 text-sm"
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value)}
      />
    </div>
  )
}