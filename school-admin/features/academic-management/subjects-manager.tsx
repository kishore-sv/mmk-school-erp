"use client"

import { useEffect, useState } from "react"

import { ConfirmDialog } from "@/components/confirm-dialog"
import { ListEmptyState } from "@/components/list-empty-state"
import { StatusBadge } from "@/components/status-badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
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

type Subject = {
  id: string
  name: string
  code: string
  description: string | null
  category: string
  classification: string
  maxMarks: number | null
  passingMarks: number | null
  status: string
}

const categorySelectOptions: Record<string, string> = {
  language_1: "Language 1",
  language_2: "Language 2",
  language_3: "Language 3",
  mathematics: "Mathematics",
  science: "Science",
  social_science: "Social science",
  computer_studies: "Computer studies",
  arts: "Arts",
  physical_education: "Physical education",
  other: "Other",
}

function formatCategoryLabel(category: string) {
  if (category === "language") {
    return categorySelectOptions.language_1
  }
  return categorySelectOptions[category] ?? category.replaceAll("_", " ")
}

const classificationLabels: Record<string, string> = {
  theory: "Theory",
  practical: "Practical",
  both: "Theory and practical",
}

const empty = {
  name: "",
  code: "",
  description: "",
  category: "other",
  classification: "theory",
  maxMarks: "",
  passingMarks: "",
}

export function SubjectsManager() {
  const [subjects, setSubjects] = useState<Subject[]>([])
  const [loading, setLoading] = useState(true)
  const [pending, setPending] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [removeId, setRemoveId] = useState<string | null>(null)
  const [form, setForm] = useState(empty)

  async function load() {
    setLoading(true)
    try {
      const result = await api<{ subjects: Subject[] }>("/subjects")
      setSubjects(result.subjects)
    } catch (caught) {
      notifyApiFailure(caught, "Subjects could not be loaded")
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
  }

  function normalizeCategory(category: string) {
    return category === "language" ? "language_1" : category
  }

  function beginEdit(subject: Subject) {
    setEditingId(subject.id)
    setForm({
      name: subject.name,
      code: subject.code,
      description: subject.description ?? "",
      category: normalizeCategory(subject.category),
      classification: subject.classification,
      maxMarks: subject.maxMarks != null ? String(subject.maxMarks) : "",
      passingMarks: subject.passingMarks != null ? String(subject.passingMarks) : "",
    })
  }

  async function save(event: React.FormEvent) {
    event.preventDefault()
    setPending(true)
    const max = form.maxMarks.trim()
    const pass = form.passingMarks.trim()
    const body = {
      name: form.name.trim(),
      code: form.code.trim(),
      description: form.description.trim() || undefined,
      category: form.category,
      classification: form.classification,
      maxMarks: max ? Number.parseInt(max, 10) : undefined,
      passingMarks: pass ? Number.parseInt(pass, 10) : undefined,
    }
    try {
      if (editingId) {
        await api(`/subjects/${editingId}`, { method: "PATCH", body: JSON.stringify(body) })
        notifySuccess("Subject updated")
      } else {
        await api("/subjects", { method: "POST", body: JSON.stringify(body) })
        notifySuccess("Subject created")
      }
      reset()
      await load()
    } catch (caught) {
      notifyApiFailure(caught, editingId ? "Subject was not updated" : "Subject was not created")
    } finally {
      setPending(false)
    }
  }

  async function confirmRemove() {
    if (!removeId) {
      return
    }
    const id = removeId
    setPending(true)
    try {
      await api(`/subjects/${id}`, { method: "DELETE" })
      notifySuccess("Subject removed")
      setRemoveId(null)
      if (editingId === id) {
        reset()
      }
      await load()
    } catch (caught) {
      notifyApiFailure(caught, "Subject was not removed")
    } finally {
      setPending(false)
    }
  }

  return (
    <div className="flex max-w-5xl flex-col gap-6">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">{editingId ? "Edit subject" : "Add subject"}</CardTitle>
        </CardHeader>
        <CardContent>
          <form className="flex flex-col gap-4" onSubmit={(event) => void save(event)}>
            <div className="grid gap-4 md:grid-cols-2">
              <Field label="Name" value={form.name} onChange={(v) => setForm((c) => ({ ...c, name: v }))} />
              <Field label="Code" value={form.code} onChange={(v) => setForm((c) => ({ ...c, code: v }))} />
              <SelectField
                label="Category"
                id="subject-category"
                value={form.category}
                options={categorySelectOptions}
                onChange={(v) => setForm((c) => ({ ...c, category: v }))}
              />
              <SelectField
                label="Classification"
                id="subject-classification"
                value={form.classification}
                options={classificationLabels}
                onChange={(v) => setForm((c) => ({ ...c, classification: v }))}
              />
              <Field
                label="Max marks (optional)"
                type="number"
                required={false}
                value={form.maxMarks}
                onChange={(v) => setForm((c) => ({ ...c, maxMarks: v }))}
              />
              <Field
                label="Passing marks (optional)"
                type="number"
                required={false}
                value={form.passingMarks}
                onChange={(v) => setForm((c) => ({ ...c, passingMarks: v }))}
              />
            </div>
            <Field
              label="Description (optional)"
              required={false}
              value={form.description}
              onChange={(v) => setForm((c) => ({ ...c, description: v }))}
            />
            <div className="flex flex-wrap gap-2">
              <Button type="submit" disabled={pending}>
                {pending ? "Saving..." : editingId ? "Save changes" : "Create subject"}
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

      <div className="flex flex-col gap-3">
        <h2 className="text-lg font-medium">Subject catalogue</h2>
        {loading ? <p className="text-muted-foreground text-sm">Loading subjects...</p> : null}
        {!loading && subjects.length === 0 ? (
          <ListEmptyState title="No subjects yet" description="Add subjects to your catalogue using the form above." />
        ) : null}
        {!loading && subjects.length > 0 ? (
          <div className="rounded-xl border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Code</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Category</TableHead>
                  <TableHead>Classification</TableHead>
                  <TableHead className="hidden sm:table-cell">Marks</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {subjects.map((subject) => (
                  <TableRow key={subject.id}>
                    <TableCell className="font-medium whitespace-normal">{subject.name}</TableCell>
                    <TableCell>{subject.code}</TableCell>
                    <TableCell>
                      <StatusBadge value={subject.status} />
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {formatCategoryLabel(subject.category)}
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {classificationLabels[subject.classification] ?? subject.classification}
                    </TableCell>
                    <TableCell className="text-muted-foreground hidden sm:table-cell">
                      {subject.maxMarks != null
                        ? `${subject.passingMarks ?? "-"} / ${subject.maxMarks}`
                        : "-"}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex flex-wrap justify-end gap-2">
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={pending}
                          onClick={() => beginEdit(subject)}
                        >
                          Edit
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={pending}
                          onClick={() => setRemoveId(subject.id)}
                        >
                          Remove
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        ) : null}
      </div>

      <ConfirmDialog
        open={removeId !== null}
        onOpenChange={(open) => {
          if (!open && !pending) {
            setRemoveId(null)
          }
        }}
        title="Remove subject?"
        description="This subject will be removed from the school catalogue."
        confirmLabel="Remove subject"
        pending={pending}
        onConfirm={confirmRemove}
      />
    </div>
  )
}

function SelectField({
  label,
  id,
  value,
  options,
  onChange,
}: {
  label: string
  id: string
  value: string
  options: Record<string, string>
  onChange: (value: string) => void
}) {
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id}>{label}</Label>
      <select
        id={id}
        className="border-input bg-background h-9 w-full rounded-md border px-3 text-sm"
        value={value}
        onChange={(event) => onChange(event.target.value)}
      >
        {Object.entries(options).map(([key, text]) => (
          <option key={key} value={key}>
            {text}
          </option>
        ))}
      </select>
    </div>
  )
}

function Field({
  label,
  value,
  onChange,
  type = "text",
  required = true,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  type?: string
  required?: boolean
}) {
  const id = label.toLowerCase().replace(/[^a-z0-9]+/g, "-")
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id}>{label}</Label>
      <Input id={id} type={type} value={value} required={required} onChange={(event) => onChange(event.target.value)} />
    </div>
  )
}