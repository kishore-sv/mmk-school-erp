"use client"

import { useEffect, useMemo, useState } from "react"

import { ListEmptyState } from "@/components/list-empty-state"
import { StatusBadge } from "@/components/status-badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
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

type AcademicYear = {
  id: string
  name: string
  code: string
  startDate: string
  endDate: string
  admissionStartDate: string | null
  admissionEndDate: string | null
  status: string
  description: string | null
}

type FormState = {
  name: string
  code: string
  startDate: string
  endDate: string
  admissionStartDate: string
  admissionEndDate: string
  description: string
  allowOverlap: boolean
}

const emptyForm: FormState = {
  name: "",
  code: "",
  startDate: "",
  endDate: "",
  admissionStartDate: "",
  admissionEndDate: "",
  description: "",
  allowOverlap: false,
}

function formatRange(start: string, end: string) {
  return `${start} → ${end}`
}

export function AcademicYearsManager() {
  const [years, setYears] = useState<AcademicYear[]>([])
  const [loading, setLoading] = useState(true)
  const [pending, setPending] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editingStatus, setEditingStatus] = useState<string | null>(null)
  const [form, setForm] = useState<FormState>(emptyForm)

  const editingActive = editingStatus === "active"

  async function load() {
    setLoading(true)
    try {
      const result = await api<{ academicYears: AcademicYear[] }>("/academic-years")
      setYears(result.academicYears)
    } catch (caught) {
      notifyApiFailure(caught, "Academic years could not be loaded")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void load()
  }, [])

  const activeYear = useMemo(() => years.find((year) => year.status === "active"), [years])

  function resetForm() {
    setEditingId(null)
    setEditingStatus(null)
    setForm(emptyForm)
  }

  function beginEdit(year: AcademicYear) {
    setEditingId(year.id)
    setEditingStatus(year.status)
    setForm({
      name: year.name,
      code: year.code,
      startDate: year.startDate,
      endDate: year.endDate,
      admissionStartDate: year.admissionStartDate ?? "",
      admissionEndDate: year.admissionEndDate ?? "",
      description: year.description ?? "",
      allowOverlap: false,
    })
  }

  function payloadFromForm() {
    const shared = {
      name: form.name.trim(),
      admissionStartDate: form.admissionStartDate || undefined,
      admissionEndDate: form.admissionEndDate || undefined,
      description: form.description.trim() || undefined,
    }
    if (editingActive) {
      return shared
    }
    return {
      ...shared,
      code: form.code.trim(),
      startDate: form.startDate,
      endDate: form.endDate,
      allowOverlap: form.allowOverlap,
    }
  }

  async function save(event: React.FormEvent) {
    event.preventDefault()
    setPending(true)
    try {
      if (editingId) {
        await api(`/academic-years/${editingId}`, {
          method: "PATCH",
          body: JSON.stringify(payloadFromForm()),
        })
        notifySuccess("Academic year updated")
      } else {
        await api("/academic-years", {
          method: "POST",
          body: JSON.stringify(payloadFromForm()),
        })
        notifySuccess("Academic year created")
      }
      resetForm()
      await load()
    } catch (caught) {
      notifyApiFailure(caught, editingId ? "Academic year was not updated" : "Academic year was not created")
    } finally {
      setPending(false)
    }
  }

  async function activate(id: string) {
    setPending(true)
    try {
      await api(`/academic-years/${id}/activate`, { method: "POST", body: "{}" })
      notifySuccess("Academic year set as active")
      await load()
    } catch (caught) {
      notifyApiFailure(caught, "Academic year was not activated")
    } finally {
      setPending(false)
    }
  }

  async function deactivate(id: string) {
    setPending(true)
    try {
      await api(`/academic-years/${id}/deactivate`, { method: "POST", body: "{}" })
      notifySuccess("Academic year deactivated", "You can edit dates or activate again when ready.")
      if (editingId === id) {
        setEditingStatus("upcoming")
      }
      await load()
    } catch (caught) {
      notifyApiFailure(caught, "Academic year was not deactivated")
    } finally {
      setPending(false)
    }
  }

  return (
    <div className="flex max-w-5xl flex-col gap-6">
      {activeYear ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Active academic year</CardTitle>
            <CardDescription>Routine operations use this year until you activate another.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center gap-3 text-sm">
              <span className="font-medium">{activeYear.name}</span>
              <span className="text-muted-foreground">{activeYear.code}</span>
              <StatusBadge value={activeYear.status} />
              <span className="text-muted-foreground">{formatRange(activeYear.startDate, activeYear.endDate)}</span>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={pending}
                onClick={() => beginEdit(activeYear)}
              >
                Edit
              </Button>
              <Button type="button" size="sm" variant="outline" disabled={pending} onClick={() => void deactivate(activeYear.id)}>
                Deactivate
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">No active academic year</CardTitle>
            <CardDescription>Create a year and activate it when the school is ready to operate on that cycle.</CardDescription>
          </CardHeader>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">{editingId ? "Edit academic year" : "Add academic year"}</CardTitle>
          <CardDescription>
            {editingActive
              ? "While this year is active you can change the name, description, and admission dates. Deactivate it to change code or term dates."
              : "Each school defines its own years and date ranges. Overlapping ranges are blocked unless you confirm overlap."}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form className="flex flex-col gap-4" onSubmit={(event) => void save(event)}>
            <div className="grid gap-4 md:grid-cols-2">
              <Field label="Name" value={form.name} onChange={(value) => setForm((c) => ({ ...c, name: value }))} />
              <Field
                label="Code"
                value={form.code}
                disabled={editingActive}
                onChange={(value) => setForm((c) => ({ ...c, code: value }))}
              />
              <Field
                label="Start date"
                type="date"
                value={form.startDate}
                disabled={editingActive}
                onChange={(value) => setForm((c) => ({ ...c, startDate: value }))}
              />
              <Field
                label="End date"
                type="date"
                value={form.endDate}
                disabled={editingActive}
                onChange={(value) => setForm((c) => ({ ...c, endDate: value }))}
              />
              <Field
                label="Admission start (optional)"
                type="date"
                value={form.admissionStartDate}
                onChange={(value) => setForm((c) => ({ ...c, admissionStartDate: value }))}
              />
              <Field
                label="Admission end (optional)"
                type="date"
                value={form.admissionEndDate}
                onChange={(value) => setForm((c) => ({ ...c, admissionEndDate: value }))}
              />
            </div>
            <Field
              label="Description (optional)"
              value={form.description}
              required={false}
              onChange={(value) => setForm((c) => ({ ...c, description: value }))}
            />
            {editingActive ? null : (
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={form.allowOverlap}
                  onChange={(event) => setForm((c) => ({ ...c, allowOverlap: event.target.checked }))}
                />
                Allow intentional overlap with another year&apos;s dates
              </label>
            )}
            <div className="flex flex-wrap gap-2">
              <Button type="submit" disabled={pending}>
                {pending ? "Saving..." : editingId ? "Save changes" : "Create academic year"}
              </Button>
              {editingId ? (
                <Button type="button" variant="outline" disabled={pending} onClick={resetForm}>
                  Cancel edit
                </Button>
              ) : null}
            </div>
          </form>
        </CardContent>
      </Card>

      <div className="flex flex-col gap-3">
        <h2 className="text-lg font-medium">All academic years</h2>
        {loading ? <p className="text-muted-foreground text-sm">Loading academic years...</p> : null}
        {!loading && years.length === 0 ? (
          <ListEmptyState
            title="No academic years yet"
            description="Add the first year using the form above."
          />
        ) : null}
        {!loading && years.length > 0 ? (
          <div className="rounded-xl border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Code</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Term dates</TableHead>
                  <TableHead className="hidden md:table-cell">Description</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {years.map((year) => (
                  <TableRow key={year.id}>
                    <TableCell className="font-medium whitespace-normal">{year.name}</TableCell>
                    <TableCell>{year.code}</TableCell>
                    <TableCell>
                      <StatusBadge value={year.status} />
                    </TableCell>
                    <TableCell className="text-muted-foreground">{formatRange(year.startDate, year.endDate)}</TableCell>
                    <TableCell className="text-muted-foreground hidden max-w-[240px] truncate md:table-cell">
                      {year.description ?? "-"}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex flex-wrap justify-end gap-2">
                        {year.status === "draft" || year.status === "upcoming" || year.status === "active" ? (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            disabled={pending}
                            onClick={() => beginEdit(year)}
                          >
                            Edit
                          </Button>
                        ) : null}
                        {year.status === "active" ? (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            disabled={pending}
                            onClick={() => void deactivate(year.id)}
                          >
                            Deactivate
                          </Button>
                        ) : null}
                        {year.status === "draft" || year.status === "upcoming" ? (
                          <Button type="button" size="sm" disabled={pending} onClick={() => void activate(year.id)}>
                            Set active
                          </Button>
                        ) : null}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        ) : null}
      </div>

    </div>
  )
}

function Field({
  label,
  value,
  onChange,
  type = "text",
  required = true,
  disabled = false,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  type?: string
  required?: boolean
  disabled?: boolean
}) {
  const id = label.toLowerCase().replace(/[^a-z0-9]+/g, "-")
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        type={type}
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value)}
        required={required && !disabled}
      />
    </div>
  )
}