"use client"

import { useCallback, useEffect, useState } from "react"

import { ListEmptyState } from "@/components/list-empty-state"
import { StatusBadge } from "@/components/status-badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Sheet,
  SheetContent,
  SheetDescription,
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

import { FEE_HEAD_CATEGORIES, type FeeHead } from "./fee-types"

export function FeeHeadsTab() {
  const [heads, setHeads] = useState<FeeHead[]>([])
  const [loading, setLoading] = useState(false)
  const [sheetOpen, setSheetOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [pending, setPending] = useState(false)
  const [form, setForm] = useState({
    name: "",
    code: "",
    description: "",
    category: "other" as (typeof FEE_HEAD_CATEGORIES)[number],
    defaultMandatory: true,
    defaultRecurrence: "recurring",
    status: "active",
  })

  const loadHeads = useCallback(async () => {
    setLoading(true)
    try {
      const res = await api<{ heads: FeeHead[] }>("/fees/heads?pageSize=100")
      setHeads(res.heads)
    } catch (error) {
      notifyApiFailure(error, "Fee heads could not be loaded.")
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadHeads()
  }, [loadHeads])

  function openCreate() {
    setEditingId(null)
    setForm({
      name: "",
      code: "",
      description: "",
      category: "other",
      defaultMandatory: true,
      defaultRecurrence: "recurring",
      status: "active",
    })
    setSheetOpen(true)
  }

  function openEdit(head: FeeHead) {
    setEditingId(head.id)
    setForm({
      name: head.name,
      code: head.code,
      description: head.description ?? "",
      category: (head.category as (typeof FEE_HEAD_CATEGORIES)[number]) ?? "other",
      defaultMandatory: head.defaultMandatory,
      defaultRecurrence: head.defaultRecurrence,
      status: head.status,
    })
    setSheetOpen(true)
  }

  async function saveHead() {
    if (!form.name.trim() || !form.code.trim()) {
      return
    }
    setPending(true)
    try {
      const body = {
        name: form.name.trim(),
        code: form.code.trim(),
        description: form.description.trim() || undefined,
        category: form.category,
        defaultMandatory: form.defaultMandatory,
        defaultRecurrence: form.defaultRecurrence as "one_time" | "recurring",
        status: form.status as "active" | "inactive" | "archived",
      }
      if (editingId) {
        await api(`/fees/heads/${editingId}`, { method: "PATCH", body: JSON.stringify(body) })
        notifySuccess("Fee head updated.")
      } else {
        await api("/fees/heads", { method: "POST", body: JSON.stringify(body) })
        notifySuccess("Fee head created.")
      }
      setSheetOpen(false)
      await loadHeads()
    } catch (error) {
      notifyApiFailure(error, "Fee head could not be saved.")
    } finally {
      setPending(false)
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-muted-foreground text-sm">
          Fee heads are reusable categories used when you build class-wise fee structures.
        </p>
        <Button type="button" onClick={openCreate}>
          Add fee head
        </Button>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">School fee heads</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="text-muted-foreground text-sm">Loading fee heads...</p>
          ) : heads.length === 0 ? (
            <ListEmptyState
              title="No fee heads yet"
              description="Create tuition, transport, and other fee heads before building structures."
            />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Code</TableHead>
                  <TableHead>Category</TableHead>
                  <TableHead>Default</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="w-[100px]" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {heads.map((head) => (
                  <TableRow key={head.id}>
                    <TableCell className="font-medium">{head.name}</TableCell>
                    <TableCell>{head.code}</TableCell>
                    <TableCell className="capitalize">{head.category ?? "other"}</TableCell>
                    <TableCell className="text-muted-foreground text-sm">
                      {head.defaultMandatory ? "Mandatory" : "Optional"} ·{" "}
                      {head.defaultRecurrence === "one_time" ? "One time" : "Recurring"}
                    </TableCell>
                    <TableCell>
                      <StatusBadge value={head.status} />
                    </TableCell>
                    <TableCell>
                      <Button type="button" variant="ghost" size="sm" onClick={() => openEdit(head)}>
                        Edit
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
        <SheetContent className="flex w-full flex-col gap-0 overflow-y-auto sm:max-w-md">
          <SheetHeader className="border-b px-6 py-4 pr-12">
            <SheetTitle>{editingId ? "Edit fee head" : "New fee head"}</SheetTitle>
            <SheetDescription>Codes are stored in uppercase and must be unique per school.</SheetDescription>
          </SheetHeader>
          <div className="space-y-4 px-6 py-6">
            <div className="space-y-2">
              <Label htmlFor="head-name">Name</Label>
              <Input
                id="head-name"
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="head-code">Code</Label>
              <Input
                id="head-code"
                value={form.code}
                disabled={Boolean(editingId)}
                onChange={(e) => setForm((f) => ({ ...f, code: e.target.value }))}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="head-category">Category</Label>
              <select
                id="head-category"
                className="border-input bg-background h-9 w-full rounded-md border px-3 text-sm capitalize"
                value={form.category}
                onChange={(e) =>
                  setForm((f) => ({ ...f, category: e.target.value as (typeof FEE_HEAD_CATEGORIES)[number] }))
                }
              >
                {FEE_HEAD_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat.replaceAll("_", " ")}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="head-desc">Description</Label>
              <Input
                id="head-desc"
                value={form.description}
                onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
              />
            </div>
            <div className="flex flex-wrap gap-4">
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={form.defaultMandatory}
                  onChange={(e) => setForm((f) => ({ ...f, defaultMandatory: e.target.checked }))}
                />
                Mandatory by default
              </label>
              <div className="space-y-1">
                <Label htmlFor="head-recurrence">Recurrence</Label>
                <select
                  id="head-recurrence"
                  className="border-input bg-background h-9 rounded-md border px-3 text-sm"
                  value={form.defaultRecurrence}
                  onChange={(e) => setForm((f) => ({ ...f, defaultRecurrence: e.target.value }))}
                >
                  <option value="recurring">Recurring</option>
                  <option value="one_time">One time</option>
                </select>
              </div>
            </div>
            {editingId ? (
              <div className="space-y-2">
                <Label htmlFor="head-status">Status</Label>
                <select
                  id="head-status"
                  className="border-input bg-background h-9 w-full rounded-md border px-3 text-sm"
                  value={form.status}
                  onChange={(e) => setForm((f) => ({ ...f, status: e.target.value }))}
                >
                  <option value="active">Active</option>
                  <option value="inactive">Inactive</option>
                  <option value="archived">Archived</option>
                </select>
              </div>
            ) : null}
            <Button type="button" className="w-full" disabled={pending} onClick={() => void saveHead()}>
              {pending ? "Saving..." : editingId ? "Save changes" : "Create fee head"}
            </Button>
          </div>
        </SheetContent>
      </Sheet>
    </div>
  )
}
