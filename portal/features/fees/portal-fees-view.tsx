"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import { IconWallet } from "@tabler/icons-react"

import { PortalEmptyState } from "@/components/portal-empty-state"
import { usePortalSession } from "@/components/portal-session-provider"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { FeeReceiptDialog } from "@/features/fees/fee-receipt-dialog"
import { launchOnlineFeeCheckout } from "@/features/fees/online-checkout"
import {
  createPortalOnlinePayment,
  fetchPortalFeeObligations,
  fetchPortalFeePayments,
  type PortalFeeObligation,
  type PortalFeePaymentRow,
} from "@/lib/fees/api"
import { formatInr } from "@/lib/money"
import { notifyApiFailure, notifySuccess } from "@/lib/notify"

function assignmentStatusBadge(obligation: PortalFeeObligation) {
  if (obligation.paymentStatus === "paid") return <Badge variant="outline">Paid</Badge>
  if (obligation.paymentStatus === "waived") return <Badge variant="secondary">Waived</Badge>
  if (obligation.paymentStatus === "partially_paid") return <Badge variant="secondary">Partially paid</Badge>
  return <Badge variant="destructive">Unpaid</Badge>
}

function paymentMethodLabel(row: PortalFeePaymentRow): string {
  const base = row.paymentMethod.replaceAll("_", " ")
  return row.provider ? `${base} (${row.provider})` : base
}

function installmentStatusLabel(status: string, dueDate: string): string {
  const today = new Date().toISOString().slice(0, 10)
  if (status === "paid") return "Paid"
  if (status === "partially_paid") return "Partial"
  if (status === "waived") return "Waived"
  if (dueDate < today) return "Overdue"
  return "Due"
}

function idempotencyKey(): string {
  return globalThis.crypto?.randomUUID?.() ?? `pay-${Date.now()}-${Math.random().toString(36).slice(2)}`
}

export function PortalFeesView({
  role,
  title,
  description,
}: {
  role: "parent" | "student"
  title: string
  description: string
}) {
  const { user, ready } = usePortalSession()
  const [obligations, setObligations] = useState<PortalFeeObligation[]>([])
  const [payments, setPayments] = useState<PortalFeePaymentRow[]>([])
  const [loading, setLoading] = useState(true)
  const [payingAssignmentId, setPayingAssignmentId] = useState<string | null>(null)
  const [receiptId, setReceiptId] = useState<string | null>(null)

  const totalBalancePaise = useMemo(
    () => obligations.reduce((sum, row) => sum + row.balancePaise, 0),
    [obligations],
  )

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const [obligationResult, paymentResult] = await Promise.all([
        fetchPortalFeeObligations(),
        fetchPortalFeePayments(),
      ])
      setObligations(obligationResult.obligations)
      setPayments(paymentResult.payments)
    } catch (caught) {
      notifyApiFailure(caught, "Fees could not be loaded")
      setObligations([])
      setPayments([])
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (!ready || !user) return
    void load()
  }, [load, ready, user, user?.selectedStudent?.studentId])

  async function payBalance(obligation: PortalFeeObligation) {
    if (obligation.balancePaise <= 0) return
    setPayingAssignmentId(obligation.assignmentId)
    try {
      const order = await createPortalOnlinePayment({
        assignmentId: obligation.assignmentId,
        amountRupees: (obligation.balancePaise / 100).toFixed(2),
        idempotencyKey: idempotencyKey(),
      })
      if (!order.checkout) {
        notifyApiFailure(new Error("Checkout unavailable."), "Payment could not be started")
        return
      }
      await launchOnlineFeeCheckout(order.checkout, {
        onComplete: () => {
          notifySuccess("Payment submitted.", "Balances refresh when the gateway confirms payment.")
          void load()
        },
        onClose: () => {
          void load()
        },
      })
    } catch (caught) {
      notifyApiFailure(caught, "Payment could not be started")
    } finally {
      setPayingAssignmentId(null)
    }
  }

  if (!ready || loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-32 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    )
  }

  if (user?.role !== role) {
    return null
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        <p className="text-muted-foreground mt-1 text-sm">{description}</p>
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-4 pb-3">
          <div>
            <CardTitle className="text-base">Outstanding balance</CardTitle>
            <CardDescription>Active fee assignments for the current academic year.</CardDescription>
          </div>
          <IconWallet className="text-muted-foreground size-8 shrink-0" aria-hidden />
        </CardHeader>
        <CardContent>
          <p className="text-3xl font-semibold tabular-nums">{formatInr(totalBalancePaise)}</p>
          {totalBalancePaise <= 0 ? (
            <p className="text-muted-foreground mt-2 text-sm">You have no outstanding fee balance.</p>
          ) : (
            <p className="text-muted-foreground mt-2 text-sm">
              Pay online with UPI, card, or net banking through the school&apos;s payment gateway.
            </p>
          )}
        </CardContent>
      </Card>

      {obligations.length === 0 ? (
        <PortalEmptyState
          title="No fee assignments"
          description="When the school assigns a fee structure, balances and installments appear here."
        />
      ) : (
        <div className="space-y-4">
          {obligations.map((obligation) => (
            <Card key={obligation.assignmentId}>
              <CardHeader className="pb-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <CardTitle className="text-base">{obligation.structureName}</CardTitle>
                    <CardDescription className="mt-1">
                      Payable {formatInr(obligation.payableTotalPaise)} · Paid {formatInr(obligation.paidTotalPaise)}
                    </CardDescription>
                  </div>
                  <div className="flex flex-col items-end gap-2">
                    <div className="text-right">
                      <p className="text-muted-foreground text-xs uppercase tracking-wide">Balance</p>
                      <p className="text-lg font-semibold tabular-nums">{formatInr(obligation.balancePaise)}</p>
                    </div>
                    {assignmentStatusBadge(obligation)}
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                {obligation.installments.length > 0 ? (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Installment</TableHead>
                        <TableHead>Due</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead className="text-right">Remaining</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {obligation.installments.map((inst) => {
                        const remaining = inst.amountPaise - inst.paidPaise
                        const status = installmentStatusLabel(inst.status, inst.dueDate)
                        return (
                          <TableRow key={inst.id}>
                            <TableCell>{inst.name}</TableCell>
                            <TableCell>{inst.dueDate}</TableCell>
                            <TableCell>
                              <Badge variant={status === "Overdue" ? "destructive" : "secondary"}>{status}</Badge>
                            </TableCell>
                            <TableCell className="text-right tabular-nums">{formatInr(remaining)}</TableCell>
                          </TableRow>
                        )
                      })}
                    </TableBody>
                  </Table>
                ) : null}
                {obligation.balancePaise > 0 ? (
                  <Button
                    type="button"
                    disabled={payingAssignmentId === obligation.assignmentId}
                    onClick={() => void payBalance(obligation)}
                  >
                    {payingAssignmentId === obligation.assignmentId ? "Opening payment…" : "Pay balance"}
                  </Button>
                ) : (
                  <p className="text-muted-foreground text-sm">No balance due. Download receipts from payment history below.</p>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Payment history</CardTitle>
          <CardDescription>Successful payments for the current academic year, including cash and online.</CardDescription>
        </CardHeader>
        <CardContent>
          {payments.length === 0 ? (
            <p className="text-muted-foreground text-sm">No recorded payments yet.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Fee</TableHead>
                  <TableHead>Mode</TableHead>
                  <TableHead className="text-right">Amount</TableHead>
                  <TableHead className="text-right">Receipt</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {payments.map((row) => (
                  <TableRow key={row.id}>
                    <TableCell>{new Date(row.paymentDate).toLocaleDateString("en-IN")}</TableCell>
                    <TableCell>{row.structureName ?? "-"}</TableCell>
                    <TableCell className="capitalize">{paymentMethodLabel(row)}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatInr(row.amountPaise)}</TableCell>
                    <TableCell className="text-right">
                      {row.receiptId ? (
                        <Button type="button" variant="outline" size="sm" onClick={() => setReceiptId(row.receiptId)}>
                          Download
                        </Button>
                      ) : (
                        <span className="text-muted-foreground text-xs">Pending</span>
                      )}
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