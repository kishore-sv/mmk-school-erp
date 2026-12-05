"use client"

import { useCallback, useEffect, useState } from "react"
import { IconPrinter } from "@tabler/icons-react"

import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Skeleton } from "@/components/ui/skeleton"
import { api } from "@/lib/api"
import { formatInr } from "@/lib/money"
import { notifyApiFailure } from "@/lib/notify"

import { printFeeReceipt } from "./fee-receipt-print"

type FeeReceiptSnapshot = {
  school: { name: string; code: string; logoUrl?: string | null }
  receiptNumber: string
  student: { name: string } | null
  assignment: { structureName: string } | null
  payment: { amountFormatted: string; method: string; reference: string | null; date: string }
  lineItems: Array<{ code: string; name: string; amountPaise: number }>
}

function ReceiptBody({ snapshot, generatedAt }: { snapshot: FeeReceiptSnapshot; generatedAt: string }) {
  return (
    <div className="space-y-6 text-sm">
      <div className="border-b border-border pb-4">
        <div className="flex items-start gap-4">
          {snapshot.school.logoUrl ? (
            <img
              src={snapshot.school.logoUrl}
              alt=""
              className="size-16 shrink-0 rounded-md border object-contain"
            />
          ) : null}
          <div>
            <p className="text-lg font-semibold">{snapshot.school.name}</p>
            <p className="text-muted-foreground text-xs">School code: {snapshot.school.code}</p>
          </div>
        </div>
        <p className="mt-3 font-medium">Fee receipt</p>
        <p className="font-mono text-xs">{snapshot.receiptNumber}</p>
      </div>
      <dl className="grid gap-2 sm:grid-cols-2">
        <div>
          <dt className="text-muted-foreground text-xs uppercase">Student</dt>
          <dd className="font-medium">{snapshot.student?.name ?? "—"}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground text-xs uppercase">Payment date</dt>
          <dd>{new Date(snapshot.payment.date).toLocaleDateString("en-IN")}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground text-xs uppercase">Amount</dt>
          <dd className="text-lg font-semibold">{snapshot.payment.amountFormatted}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground text-xs uppercase">Mode</dt>
          <dd className="capitalize">{snapshot.payment.method.replaceAll("_", " ")}</dd>
        </div>
        {snapshot.assignment ? (
          <div className="sm:col-span-2">
            <dt className="text-muted-foreground text-xs uppercase">Fee structure</dt>
            <dd>{snapshot.assignment.structureName}</dd>
          </div>
        ) : null}
      </dl>
      {snapshot.lineItems.length > 0 ? (
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b">
              <th className="py-2">Fee head</th>
              <th className="py-2 text-right">Amount</th>
            </tr>
          </thead>
          <tbody>
            {snapshot.lineItems.map((line) => (
              <tr key={line.code} className="border-b border-border/60">
                <td className="py-2">{line.name}</td>
                <td className="py-2 text-right">{formatInr(line.amountPaise)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : null}
      <p className="text-muted-foreground text-xs">Generated {new Date(generatedAt).toLocaleString("en-IN")}.</p>
    </div>
  )
}

export function FeeReceiptDialog({
  receiptId,
  open,
  onOpenChange,
}: {
  receiptId: string | null
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const [loading, setLoading] = useState(false)
  const [receipt, setReceipt] = useState<{
    receiptNumber: string
    generatedAt: string
    snapshot: FeeReceiptSnapshot
  } | null>(null)

  const load = useCallback(async () => {
    if (!receiptId) {
      setReceipt(null)
      return
    }
    setLoading(true)
    try {
      const res = await api<{
        receipt: {
          receiptNumber: string
          generatedAt: string
          snapshot: FeeReceiptSnapshot
        }
      }>(`/fees/receipts/${encodeURIComponent(receiptId)}`)
      setReceipt(res.receipt)
    } catch (error) {
      notifyApiFailure(error, "Receipt could not be loaded.")
      setReceipt(null)
      onOpenChange(false)
    } finally {
      setLoading(false)
    }
  }, [onOpenChange, receiptId])

  useEffect(() => {
    if (!open || !receiptId) return
    void load()
  }, [load, open, receiptId])

  function onPrint() {
    if (!receipt) return
    if (!printFeeReceipt(receipt.snapshot, receipt.generatedAt)) {
      notifyApiFailure(new Error("Print failed"), "Could not open print view.")
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] max-w-lg overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Fee receipt</DialogTitle>
          <DialogDescription>{receipt?.receiptNumber ?? "Print or save as PDF from your browser."}</DialogDescription>
        </DialogHeader>
        {loading ? (
          <Skeleton className="h-64 w-full" />
        ) : receipt ? (
          <ReceiptBody snapshot={receipt.snapshot} generatedAt={receipt.generatedAt} />
        ) : null}
        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Close
          </Button>
          <Button type="button" disabled={!receipt} onClick={onPrint}>
            <IconPrinter className="size-4" aria-hidden />
            Print / PDF
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}