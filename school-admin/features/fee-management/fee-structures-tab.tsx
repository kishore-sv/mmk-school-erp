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
import { AcademicScopeFilters } from "@/features/examination/academic-scope-filters"
import { useAcademicScope } from "@/features/examination/use-academic-scope"
import { api } from "@/lib/api"
import { formatInr } from "@/lib/money"
import { notifyApiFailure, notifySuccess } from "@/lib/notify"

import type { FeeHead, FeeStructureSummary } from "./fee-types"

type StructureItem = {
  id: string
  feeHeadId: string
  amountPaise: number
  mandatory: boolean
  recurrence: string
  description: string | null
  displayOrder: number
}

type StructureDetail = {
  structure: FeeStructureSummary
  items: StructureItem[]
  installments: Array<{
    id: string
    name: string
    amountPaise: number
    dueDate: string
    sequence: number
  }>
}

export function FeeStructuresTab() {
  const scope = useAcademicScope()
  const [structures, setStructures] = useState<FeeStructureSummary[]>([])
  const [heads, setHeads] = useState<FeeHead[]>([])
  const [loading, setLoading] = useState(false)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [detail, setDetail] = useState<StructureDetail | null>(null)
  const [createOpen, setCreateOpen] = useState(false)
  const [copyOpen, setCopyOpen] = useState(false)
  const [pending, setPending] = useState(false)
  const [createForm, setCreateForm] = useState({
    name: "",
    paymentMode: "one_time" as "one_time" | "installments",
    feeHeadId: "",
    amountRupees: "",
  })
  const [copyDest, setCopyDest] = useState({
    academicYearId: "",
    gradeId: "",
    sectionId: "",
    conflictMode: "skip" as "skip" | "replace" | "cancel",
  })

  const loadHeads = useCallback(async () => {
    try {
      const res = await api<{ heads: FeeHead[] }>("/fees/heads?status=active&pageSize=100")
      setHeads(res.heads)
    } catch (error) {
      notifyApiFailure(error, "Fee heads could not be loaded.")
    }
  }, [])

  const loadStructures = useCallback(async () => {
    if (!scope.academicYearId || !scope.gradeId || !scope.sectionId) {
      setStructures([])
      return
    }
    setLoading(true)
    try {
      const res = await api<{ structures: FeeStructureSummary[] }>(
        `/fees/structures?academicYearId=${scope.academicYearId}&gradeId=${scope.gradeId}&sectionId=${scope.sectionId}`,
      )
      setStructures(res.structures)
    } catch (error) {
      notifyApiFailure(error, "Fee structures could not be loaded.")
    } finally {
      setLoading(false)
    }
  }, [scope.academicYearId, scope.gradeId, scope.sectionId])

  const loadDetail = useCallback(async (structureId: string) => {
    try {
      const res = await api<StructureDetail>(`/fees/structures/${structureId}`)
      setDetail(res)
      setSelectedId(structureId)
    } catch (error) {
      notifyApiFailure(error, "Structure details could not be loaded.")
    }
  }, [])

  useEffect(() => {
    void loadHeads()
  }, [loadHeads])

  useEffect(() => {
    void loadStructures()
    setDetail(null)
    setSelectedId(null)
  }, [loadStructures])

  async function createStructure() {
    if (!scope.academicYearId || !scope.gradeId || !scope.sectionId) {
      return
    }
    if (!createForm.name.trim() || !createForm.feeHeadId || !createForm.amountRupees.trim()) {
      return
    }
    setPending(true)
    try {
      await api("/fees/structures", {
        method: "POST",
        body: JSON.stringify({
          academicYearId: scope.academicYearId,
          gradeId: scope.gradeId,
          sectionId: scope.sectionId,
          name: createForm.name.trim(),
          paymentMode: createForm.paymentMode,
          items: [
            {
              feeHeadId: createForm.feeHeadId,
              amountRupees: createForm.amountRupees.trim(),
            },
          ],
        }),
      })
      notifySuccess("Fee structure created.")
      setCreateOpen(false)
      setCreateForm({ name: "", paymentMode: "one_time", feeHeadId: "", amountRupees: "" })
      await loadStructures()
    } catch (error) {
      notifyApiFailure(error, "Fee structure could not be created.")
    } finally {
      setPending(false)
    }
  }

  async function copyStructures() {
    if (!scope.academicYearId || !scope.gradeId || !scope.sectionId) {
      return
    }
    if (!copyDest.academicYearId || !copyDest.gradeId || !copyDest.sectionId) {
      return
    }
    setPending(true)
    try {
      await api("/fees/structures/copy", {
        method: "POST",
        body: JSON.stringify({
          sourceAcademicYearId: scope.academicYearId,
          sourceGradeId: scope.gradeId,
          sourceSectionId: scope.sectionId,
          destinations: [
            {
              academicYearId: copyDest.academicYearId,
              gradeId: copyDest.gradeId,
              sectionId: copyDest.sectionId,
            },
          ],
          conflictMode: copyDest.conflictMode,
        }),
      })
      notifySuccess("Fee structures copied.")
      setCopyOpen(false)
    } catch (error) {
      notifyApiFailure(error, "Structures could not be copied.")
    } finally {
      setPending(false)
    }
  }

  const scopeReady = Boolean(scope.academicYearId && scope.gradeId && scope.sectionId)

  return (
    <div className="space-y-4">
      <AcademicScopeFilters
        years={scope.years}
        grades={scope.grades}
        sections={scope.sections}
        academicYearId={scope.academicYearId}
        gradeId={scope.gradeId}
        sectionId={scope.sectionId}
        onAcademicYearChange={scope.setAcademicYearId}
        onGradeChange={scope.setGradeId}
        onSectionChange={scope.setSectionId}
      />

      {scopeReady ? (
        <div className="flex flex-wrap gap-2">
          <Button type="button" onClick={() => setCreateOpen(true)}>
            New structure
          </Button>
          <Button type="button" variant="outline" onClick={() => setCopyOpen(true)}>
            Copy to another class
          </Button>
        </div>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Structures in this section</CardTitle>
          </CardHeader>
          <CardContent>
            {!scopeReady ? (
              <p className="text-muted-foreground text-sm">Choose academic year, class, and section.</p>
            ) : loading ? (
              <p className="text-muted-foreground text-sm">Loading structures...</p>
            ) : structures.length === 0 ? (
              <ListEmptyState
                title="No structures for this class"
                description="Create a structure with fee heads and amounts for this section."
              />
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Version</TableHead>
                    <TableHead>Mode</TableHead>
                    <TableHead />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {structures.map((row) => (
                    <TableRow key={row.id} data-state={selectedId === row.id ? "selected" : undefined}>
                      <TableCell className="font-medium">{row.name}</TableCell>
                      <TableCell>v{row.version}</TableCell>
                      <TableCell className="capitalize">{row.paymentMode.replaceAll("_", " ")}</TableCell>
                      <TableCell>
                        <Button type="button" variant="ghost" size="sm" onClick={() => void loadDetail(row.id)}>
                          View
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Structure detail</CardTitle>
          </CardHeader>
          <CardContent>
            {!detail ? (
              <p className="text-muted-foreground text-sm">Select a structure to review line items.</p>
            ) : (
              <div className="space-y-4">
                <div>
                  <p className="font-medium">{detail.structure.name}</p>
                  <p className="text-muted-foreground text-sm">
                    Version {detail.structure.version} ·{" "}
                    <StatusBadge value={detail.structure.status} />
                  </p>
                </div>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Fee head</TableHead>
                      <TableHead className="text-right">Amount</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {detail.items.map((item) => {
                      const head = heads.find((h) => h.id === item.feeHeadId)
                      return (
                        <TableRow key={item.id}>
                          <TableCell>
                            {head ? `${head.name} (${head.code})` : item.feeHeadId}
                            {!item.mandatory ? (
                              <span className="text-muted-foreground ml-1 text-xs">optional</span>
                            ) : null}
                          </TableCell>
                          <TableCell className="text-right">{formatInr(item.amountPaise)}</TableCell>
                        </TableRow>
                      )
                    })}
                  </TableBody>
                </Table>
                {detail.installments.length > 0 ? (
                  <div>
                    <p className="mb-2 text-sm font-medium">Installments</p>
                    <ul className="text-muted-foreground space-y-1 text-sm">
                      {detail.installments.map((inst) => (
                        <li key={inst.id}>
                          {inst.name} - {formatInr(inst.amountPaise)} due {inst.dueDate}
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <Sheet open={createOpen} onOpenChange={setCreateOpen}>
        <SheetContent className="flex w-full flex-col gap-0 overflow-y-auto sm:max-w-md">
          <SheetHeader className="border-b px-6 py-4 pr-12">
            <SheetTitle>New fee structure</SheetTitle>
            <SheetDescription>
              Structures are scoped to the selected class and section. Add more line items later via the API or a future
              editor.
            </SheetDescription>
          </SheetHeader>
          <div className="space-y-4 px-6 py-6">
            <div className="space-y-2">
              <Label htmlFor="struct-name">Structure name</Label>
              <Input
                id="struct-name"
                value={createForm.name}
                onChange={(e) => setCreateForm((f) => ({ ...f, name: e.target.value }))}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="struct-mode">Payment mode</Label>
              <select
                id="struct-mode"
                className="border-input bg-background h-9 w-full rounded-md border px-3 text-sm"
                value={createForm.paymentMode}
                onChange={(e) =>
                  setCreateForm((f) => ({ ...f, paymentMode: e.target.value as "one_time" | "installments" }))
                }
              >
                <option value="one_time">One time</option>
                <option value="installments">Installments</option>
              </select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="struct-head">Fee head</Label>
              <select
                id="struct-head"
                className="border-input bg-background h-9 w-full rounded-md border px-3 text-sm"
                value={createForm.feeHeadId}
                onChange={(e) => setCreateForm((f) => ({ ...f, feeHeadId: e.target.value }))}
              >
                <option value="">Choose fee head</option>
                {heads.map((head) => (
                  <option key={head.id} value={head.id}>
                    {head.name} ({head.code})
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="struct-amount">Amount (₹)</Label>
              <Input
                id="struct-amount"
                inputMode="decimal"
                placeholder="5000.00"
                value={createForm.amountRupees}
                onChange={(e) => setCreateForm((f) => ({ ...f, amountRupees: e.target.value }))}
              />
            </div>
            <Button type="button" className="w-full" disabled={pending} onClick={() => void createStructure()}>
              {pending ? "Creating..." : "Create structure"}
            </Button>
          </div>
        </SheetContent>
      </Sheet>

      <Sheet open={copyOpen} onOpenChange={setCopyOpen}>
        <SheetContent className="flex w-full flex-col gap-0 overflow-y-auto sm:max-w-md">
          <SheetHeader className="border-b px-6 py-4 pr-12">
            <SheetTitle>Copy structures</SheetTitle>
            <SheetDescription>Copy all active structures from the current scope to another class and section.</SheetDescription>
          </SheetHeader>
          <div className="space-y-4 px-6 py-6">
            <AcademicScopeFilters
              years={scope.years}
              grades={scope.grades}
              sections={scope.sections}
              academicYearId={copyDest.academicYearId}
              gradeId={copyDest.gradeId}
              sectionId={copyDest.sectionId}
              onAcademicYearChange={(value) => setCopyDest((d) => ({ ...d, academicYearId: value, sectionId: "" }))}
              onGradeChange={(value) => setCopyDest((d) => ({ ...d, gradeId: value, sectionId: "" }))}
              onSectionChange={(value) => setCopyDest((d) => ({ ...d, sectionId: value }))}
            />
            <div className="space-y-2">
              <Label htmlFor="copy-conflict">If a structure name already exists</Label>
              <select
                id="copy-conflict"
                className="border-input bg-background h-9 w-full rounded-md border px-3 text-sm"
                value={copyDest.conflictMode}
                onChange={(e) =>
                  setCopyDest((d) => ({ ...d, conflictMode: e.target.value as typeof copyDest.conflictMode }))
                }
              >
                <option value="skip">Skip existing</option>
                <option value="replace">Replace when unused</option>
                <option value="cancel">Cancel on conflict</option>
              </select>
            </div>
            <Button type="button" className="w-full" disabled={pending} onClick={() => void copyStructures()}>
              {pending ? "Copying..." : "Copy structures"}
            </Button>
          </div>
        </SheetContent>
      </Sheet>
    </div>
  )
}