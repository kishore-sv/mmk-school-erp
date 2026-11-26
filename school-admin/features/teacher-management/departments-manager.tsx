"use client"

import { useCallback, useEffect, useState } from "react"

import { ConfirmDialog } from "@/components/confirm-dialog"
import { ListEmptyState } from "@/components/list-empty-state"
import { StatusBadge } from "@/components/status-badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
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

import type { Department, TeacherListItem } from "./teacher-types"

type FormState = {
  name: string
  code: string
  description: string
  headStaffId: string
}

const emptyForm = (): FormState => ({
  name: "",
  code: "",
  description: "",
  headStaffId: "",
})

export function DepartmentsManager() {
  const [departments, setDepartments] = useState<Department[]>([])
  const [teachers, setTeachers] = useState<TeacherListItem[]>([])
  const [loading, setLoading] = useState(true)
  const [sheetOpen, setSheetOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [form, setForm] = useState<FormState>(emptyForm())
  const [pending, setPending] = useState(false)
  const [archiveId, setArchiveId] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const [deptResult, teacherResult] = await Promise.all([
        api<{ departments: Department[] }>("/departments"),
        api<{ teachers: TeacherListItem[] }>("/teachers?pageSize=100&status=active&employmentStatus=active"),
      ])
      setDepartments(deptResult.departments)
      setTeachers(teacherResult.teachers)
    } catch (caught) {
      notifyApiFailure(caught, "Departments could not be loaded")
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  function openCreate() {
    setEditingId(null)
    setForm(emptyForm())
    setSheetOpen(true)
  }

  function openEdit(department: Department) {
    setEditingId(department.id)
    setForm({
      name: department.name,
      code: department.code,
      description: department.description ?? "",
      headStaffId: department.headStaffId ?? "",
    })
    setSheetOpen(true)
  }

  async function save(event: React.FormEvent) {
    event.preventDefault()
    setPending(true)
    const body = {
      name: form.name.trim(),
      code: form.code.trim(),
      description: form.description.trim() || undefined,
      headStaffId: form.headStaffId || null,
    }
    try {
      if (editingId) {
        await api(`/departments/${editingId}`, { method: "PATCH", body: JSON.stringify(body) })
        notifySuccess("Department updated")
      } else {
        await api("/departments", { method: "POST", body: JSON.stringify(body) })
        notifySuccess("Department created")
      }
      setSheetOpen(false)
      await load()
    } catch (caught) {
      notifyApiFailure(caught, editingId ? "Department was not updated" : "Department was not created")
    } finally {
      setPending(false)
    }
  }

  async function confirmArchive() {
    if (!archiveId) {
      return
    }
    setPending(true)
    try {
      await api(`/departments/${archiveId}/archive`, { method: "POST", body: "{}" })
      notifySuccess("Department archived")
      setArchiveId(null)
      await load()
    } catch (caught) {
      notifyApiFailure(caught, "Department was not archived")
    } finally {
      setPending(false)
    }
  }

  const archiveTarget = departments.find((d) => d.id === archiveId)

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h2 className="font-heading text-xl font-semibold tracking-tight">Departments</h2>
        <Button type="button" onClick={openCreate}>
          <IconPlus data-icon="inline-start" />
          Add department
        </Button>
      </div>

      {loading ? (
        <p className="text-sm text-muted-foreground">Loading departments…</p>
      ) : departments.length === 0 ? (
        <ListEmptyState
          title="No departments yet"
          description="Create departments to organize teachers."
          size="sm"
          className="py-12"
        />
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Code</TableHead>
              <TableHead>Teachers</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {departments.map((department) => (
              <TableRow key={department.id}>
                <TableCell>
                  <span className="font-medium">{department.name}</span>
                  {department.description ? (
                    <span className="mt-0.5 block text-xs text-muted-foreground">{department.description}</span>
                  ) : null}
                </TableCell>
                <TableCell>{department.code}</TableCell>
                <TableCell>{department.teacherCount}</TableCell>
                <TableCell>
                  <StatusBadge value={department.status} />
                </TableCell>
                <TableCell className="text-right">
                  <div className="flex justify-end gap-2">
                    {department.status !== "archived" ? (
                      <>
                        <Button variant="outline" size="sm" onClick={() => openEdit(department)}>
                          Edit
                        </Button>
                        <Button variant="ghost" size="sm" onClick={() => setArchiveId(department.id)}>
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
      )}

      <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
        <SheetContent side="right" className="w-full sm:max-w-md">
          <SheetHeader>
            <SheetTitle>{editingId ? "Edit department" : "Add department"}</SheetTitle>
            <SheetDescription>Department codes must be unique. Heads must be active teachers.</SheetDescription>
          </SheetHeader>
          <form className="flex flex-col gap-4 px-4 py-4" onSubmit={(event) => void save(event)}>
            <Field label="Name" value={form.name} onChange={(v) => setForm((c) => ({ ...c, name: v }))} required />
            <Field label="Code" value={form.code} onChange={(v) => setForm((c) => ({ ...c, code: v }))} required />
            <div className="flex flex-col gap-2">
              <Label htmlFor="dept-description">Description</Label>
              <textarea
                id="dept-description"
                className="border-input bg-background min-h-20 w-full rounded-md border px-3 py-2 text-sm"
                value={form.description}
                onChange={(event) => setForm((c) => ({ ...c, description: event.target.value }))}
              />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="dept-head">Department head (optional)</Label>
              <select
                id="dept-head"
                className="border-input bg-background h-9 w-full rounded-md border px-3 text-sm"
                value={form.headStaffId}
                onChange={(event) => setForm((c) => ({ ...c, headStaffId: event.target.value }))}
              >
                <option value="">None</option>
                {teachers.map((teacher) => (
                  <option key={teacher.id} value={teacher.id}>
                    {teacher.displayName}
                  </option>
                ))}
              </select>
            </div>
            <SheetFooter className="px-0">
              <Button type="button" variant="outline" onClick={() => setSheetOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={pending}>
                {pending ? "Saving…" : editingId ? "Save changes" : "Create department"}
              </Button>
            </SheetFooter>
          </form>
        </SheetContent>
      </Sheet>

      <ConfirmDialog
        open={archiveId !== null}
        onOpenChange={(open) => !open && setArchiveId(null)}
        title="Archive department?"
        description={
          archiveTarget
            ? `${archiveTarget.name} will be archived. Teachers keep their profiles but should be reassigned if needed.`
            : "This department will be archived."
        }
        confirmLabel="Archive"
        pending={pending}
        onConfirm={confirmArchive}
      />
    </div>
  )
}

function Field({
  label,
  value,
  onChange,
  required,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  required?: boolean
}) {
  const id = `dept-${label.toLowerCase()}`
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id}>{label}</Label>
      <Input id={id} value={value} required={required} onChange={(event) => onChange(event.target.value)} />
    </div>
  )
}