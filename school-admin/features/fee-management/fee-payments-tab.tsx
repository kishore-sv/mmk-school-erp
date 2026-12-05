"use client"

import { useCallback, useEffect, useState } from "react"

import { ListEmptyState } from "@/components/list-empty-state"
import { StatusBadge } from "@/components/status-badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { useAcademicScope } from "@/features/examination/use-academic-scope"
import { academicYearSelectLabel } from "@/lib/academic-year-select-label"
import { api } from "@/lib/api"
import { formatInr } from "@/lib/money"
import { notifyApiFailure } from "@/lib/notify"

import { FeeReceiptDialog } from "./fee-receipt-dialog"

type PaymentRow = {
  id: string
  receiptId: string | null
  receiptNumber: string | null
  studentName: string
  studentNumber: string
  amountPaise: number
  paymentMethod: string
  provider: string | null
  paymentReference: string | null
  paymentDate: string
  status: string
}

export function FeePaymentsTab() {
  const scope = useAcademicScope()
  const [payments, setPayments] = useState<PaymentRow[]>([])
  const [loading, setLoading] = useState(false)
  const [methodFilter, setMethodFilter] = useState("")
  const [receiptId, setReceiptId] = useState<string | null>(null)

  const loadPayments = useCallback(async () => {
    setLoading(true)
    try {
      const params = new URLSearchParams({ pageSize: "50" })
      if (methodFilter) {
        params.set("paymentMethod", methodFilter)
      }
      const res = await api<{ payments: PaymentRow[] }>(`/fees/collections/payments?${params.toString()}`)
      setPayments(res.payments)
    } catch (error) {
      notifyApiFailure(error, "Payments could not be loaded.")
    } finally {
      setLoading(false)
    }
  }, [methodFilter])

  useEffect(() => {
    void loadPayments()
  }, [loadPayments])

  return (
    <div className="space-y-4">
      <p className="text-muted-foreground text-sm">
        Active academic year for filters:{" "}
        {scope.years.find((y) => y.id === scope.academicYearId)
          ? academicYearSelectLabel(scope.years.find((y) => y.id === scope.academicYearId)!)
          : "-"}
      </p>

      <p className="flex flex-wrap items-end gap-4">
        <span className="space-y-2">
          <Label htmlFor="pay-method-filter">Payment method</Label>
          <select
            id="pay-method-filter"
            className="border-input bg-background h-9 rounded-md border px-3 text-sm"
            value={methodFilter}
            onChange={(e) => setMethodFilter(e.target.value)}
          >
            <option value="">All methods</option>
            <option value="cash">Cash</option>
            <option value="cheque">Cheque</option>
            <option value="bank_transfer">Bank transfer</option>
            <option value="other_offline">Other offline</option>
            <option value="online">Online</option>
          </select>
        </span>
      </p>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Recorded payments</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="text-muted-foreground text-sm">Loading payments...</p>
          ) : payments.length === 0 ? (
            <ListEmptyState title="No payments yet" description="Payments appear here after collections." />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Student</TableHead>
                  <TableHead className="text-right">Amount</TableHead>
                  <TableHead>Method</TableHead>
                  <TableHead>Receipt</TableHead>
                  <TableHead className="text-right">Download</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {payments.map((row) => (
                  <TableRow key={row.id}>
                    <TableCell className="text-muted-foreground text-sm">
                      {new Date(row.paymentDate).toLocaleDateString("en-IN")}
                    </TableCell>
                    <TableCell>
                      <div className="font-medium">{row.studentName}</div>
                      <div className="text-muted-foreground text-xs">{row.studentNumber}</div>
                    </TableCell>
                    <TableCell className="text-right">{formatInr(row.amountPaise)}</TableCell>
                    <TableCell className="capitalize">
                      {row.paymentMethod.replaceAll("_", " ")}
                      {row.provider ? ` (${row.provider})` : ""}
                    </TableCell>
                    <TableCell className="font-mono text-xs">{row.receiptNumber ?? "-"}</TableCell>
                    <TableCell className="text-right">
                      {row.receiptId ? (
                        <button
                          type="button"
                          className="text-primary text-sm font-medium hover:underline"
                          onClick={() => setReceiptId(row.receiptId)}
                        >
                          Receipt
                        </button>
                      ) : (
                        <span className="text-muted-foreground text-xs">—</span>
                      )}
                    </TableCell>
                    <TableCell>
                      <StatusBadge value={row.status} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <FeeReceiptDialog receiptId={receiptId} open={receiptId !== null} onOpenChange={(open) => !open && setReceiptId(null)} />
    </div>
  )
}