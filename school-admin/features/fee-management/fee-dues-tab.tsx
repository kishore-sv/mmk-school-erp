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
import { FeeReceiptDialog } from "@/features/fee-management/fee-receipt-dialog"
import { useAcademicScope } from "@/features/examination/use-academic-scope"
import { api } from "@/lib/api"
import { formatInr } from "@/lib/money"
import { notifyApiFailure, notifySuccess } from "@/lib/notify"

type DueRow = {
  assignmentId: string
  studentId: string
  studentName: string
  studentNumber: string
  rollNumber: string | null
  payableTotalPaise: number
  paidTotalPaise: number
  balancePaise: number
  nextDueDate: string | null
  paymentStatus: string
  structureName: string
}

export function FeeDuesTab() {
  const scope = useAcademicScope()
  const [dues, setDues] = useState<DueRow[]>([])
  const [loading, setLoading] = useState(false)
  const [statusFilter, setStatusFilter] = useState("")
  const [paymentOpen, setPaymentOpen] = useState(false)
  const [activeDue, setActiveDue] = useState<DueRow | null>(null)
  const [pending, setPending] = useState(false)
  const [paymentForm, setPaymentForm] = useState({
    amountRupees: "",
    paymentMethod: "cash" as "cash" | "cheque" | "bank_transfer" | "other_offline",
    paymentReference: "",
    remarks: "",
  })
  const [lastReceipt, setLastReceipt] = useState<{ id?: string; receiptNumber: string } | null>(null)
  const [receiptPreviewId, setReceiptPreviewId] = useState<string | null>(null)

  const scopeReady = Boolean(scope.academicYearId && scope.gradeId && scope.sectionId)

  const loadDues = useCallback(async () => {
    setLoading(true)
    try {
      const params = new URLSearchParams({ pageSize: "50" })
      if (scope.academicYearId) {
        params.set("academicYearId", scope.academicYearId)
      }
      if (scope.gradeId) {
        params.set("gradeId", scope.gradeId)
      }
      if (scope.sectionId) {
        params.set("sectionId", scope.sectionId)
      }
      if (statusFilter) {
        params.set("paymentStatus", statusFilter)
      }
      const res = await api<{ dues: DueRow[] }>(`/fees/collections/dues?${params.toString()}`)
      setDues(res.dues)
    } catch (error) {
      notifyApiFailure(error, "Dues could not be loaded.")
    } finally {
      setLoading(false)
    }
  }, [scope.academicYearId, scope.gradeId, scope.sectionId, statusFilter])

  useEffect(() => {
    void loadDues()
  }, [loadDues])

  function openPayment(row: DueRow) {
    setActiveDue(row)
    setPaymentForm({
      amountRupees: (row.balancePaise / 100).toFixed(2),
      paymentMethod: "cash",
      paymentReference: "",
      remarks: "",
    })
    setLastReceipt(null)
    setPaymentOpen(true)
  }

  async function recordPayment() {
    if (!activeDue || !paymentForm.amountRupees.trim()) {
      return
    }
    setPending(true)
    try {
      const res = await api<{
        receipt: { id?: string; receiptNumber: string; snapshot: unknown }
      }>("/fees/collections/offline", {
        method: "POST",
        body: JSON.stringify({
          assignmentId: activeDue.assignmentId,
          amountRupees: paymentForm.amountRupees.trim(),
          paymentMethod: paymentForm.paymentMethod,
          paymentReference: paymentForm.paymentReference.trim() || undefined,
          remarks: paymentForm.remarks.trim() || undefined,
        }),
      })
      setLastReceipt(res.receipt)
      notifySuccess(`Payment recorded. Receipt ${res.receipt.receiptNumber}.`)
      await loadDues()
    } catch (error) {
      notifyApiFailure(error, "Payment could not be recorded.")
    } finally {
      setPending(false)
    }
  }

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

      <div className="flex flex-wrap items-end gap-4">
        <div className="space-y-2">
          <Label htmlFor="due-status">Payment status</Label>
          <select
            id="due-status"
            className="border-input bg-background h-9 rounded-md border px-3 text-sm"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="">All statuses</option>
            <option value="unpaid">Unpaid</option>
            <option value="partially_paid">Partially paid</option>
            <option value="paid">Paid</option>
            <option value="overdue">Overdue</option>
          </select>
        </div>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Outstanding dues</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="text-muted-foreground text-sm">Loading dues...</p>
          ) : dues.length === 0 ? (
            <ListEmptyState
              title="No dues match this filter"
              description={scopeReady ? "Assign fees or change filters." : "Choose a class or clear filters to see dues."}
            />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Student</TableHead>
                  <TableHead>Structure</TableHead>
                  <TableHead className="text-right">Balance</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Next due</TableHead>
                  <TableHead />
                </TableRow>
              </TableHeader>
              <TableBody>
                {dues.map((row) => (
                  <TableRow key={row.assignmentId}>
                    <TableCell>
                      <div className="font-medium">{row.studentName}</div>
                      <div className="text-muted-foreground text-xs">{row.studentNumber}</div>
                    </TableCell>
                    <TableCell>{row.structureName}</TableCell>
                    <TableCell className="text-right">{formatInr(row.balancePaise)}</TableCell>
                    <TableCell>
                      <StatusBadge value={row.paymentStatus} />
                    </TableCell>
                    <TableCell className="text-muted-foreground text-sm">{row.nextDueDate ?? "-"}</TableCell>
                    <TableCell>
                      {row.balancePaise > 0 ? (
                        <Button type="button" variant="ghost" size="sm" onClick={() => openPayment(row)}>
                          Record payment
                        </Button>
                      ) : null}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Sheet open={paymentOpen} onOpenChange={setPaymentOpen}>
        <SheetContent className="flex w-full flex-col gap-0 overflow-y-auto sm:max-w-md">
          <SheetHeader className="border-b px-6 py-4 pr-12">
            <SheetTitle>Record offline payment</SheetTitle>
            <SheetDescription>
              {activeDue ? `${activeDue.studentName} · ${activeDue.structureName}` : ""}
            </SheetDescription>
          </SheetHeader>
          <div className="space-y-4 px-6 py-6">
            <div className="space-y-2">
              <Label htmlFor="pay-amt">Amount (₹)</Label>
              <Input
                id="pay-amt"
                value={paymentForm.amountRupees}
                onChange={(e) => setPaymentForm((f) => ({ ...f, amountRupees: e.target.value }))}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="pay-method">Method</Label>
              <select
                id="pay-method"
                className="border-input bg-background h-9 w-full rounded-md border px-3 text-sm"
                value={paymentForm.paymentMethod}
                onChange={(e) =>
                  setPaymentForm((f) => ({ ...f, paymentMethod: e.target.value as typeof paymentForm.paymentMethod }))
                }
              >
                <option value="cash">Cash</option>
                <option value="cheque">Cheque</option>
                <option value="bank_transfer">Bank transfer</option>
                <option value="other_offline">Other offline</option>
              </select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="pay-ref">Reference</Label>
              <Input
                id="pay-ref"
                value={paymentForm.paymentReference}
                onChange={(e) => setPaymentForm((f) => ({ ...f, paymentReference: e.target.value }))}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="pay-remarks">Remarks</Label>
              <Input
                id="pay-remarks"
                value={paymentForm.remarks}
                onChange={(e) => setPaymentForm((f) => ({ ...f, remarks: e.target.value }))}
              />
            </div>
            <Button type="button" className="w-full" disabled={pending} onClick={() => void recordPayment()}>
              {pending ? "Recording..." : "Record payment"}
            </Button>
            {lastReceipt ? (
              <div className="space-y-2">
                <p className="text-muted-foreground text-sm">
                  Receipt <span className="font-medium text-foreground">{lastReceipt.receiptNumber}</span> generated.
                </p>
                {lastReceipt.id ? (
                  <Button type="button" variant="outline" className="w-full" onClick={() => setReceiptPreviewId(lastReceipt.id!)}>
                    Download receipt
                  </Button>
                ) : null}
              </div>
            ) : null}
          </div>
        </SheetContent>
      </Sheet>

      <FeeReceiptDialog
        receiptId={receiptPreviewId}
        open={receiptPreviewId !== null}
        onOpenChange={(open) => !open && setReceiptPreviewId(null)}
      />
    </div>
  )
}