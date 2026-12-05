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
import { FeeReceiptDocument, printFeeReceipt } from "@/features/fees/fee-receipt-document"
import { fetchPortalFeeReceipt } from "@/lib/fees/api"
import { notifyApiFailure } from "@/lib/notify"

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
  const [receipt, setReceipt] = useState<Awaited<ReturnType<typeof fetchPortalFeeReceipt>> | null>(null)

  const load = useCallback(async () => {
    if (!receiptId) {
      setReceipt(null)
      return
    }
    setLoading(true)
    try {
      const data = await fetchPortalFeeReceipt(receiptId)
      setReceipt(data)
    } catch (caught) {
      notifyApiFailure(caught, "Receipt could not be loaded")
      setReceipt(null)
      onOpenChange(false)
    } finally {
      setLoading(false)
    }
  }, [onOpenChange, receiptId])

  useEffect(() => {
    if (!open || !receiptId) {
      return
    }
    void load()
  }, [load, open, receiptId])

  function onPrint() {
    if (!receipt) {
      return
    }
    if (!printFeeReceipt(receipt.receipt.snapshot, receipt.receipt.generatedAt)) {
      notifyApiFailure(new Error("Popup blocked"), "Could not open print view. Allow pop-ups for this site and try again.")
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] max-w-lg overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Fee receipt</DialogTitle>
          <DialogDescription>
            {receipt ? receipt.receipt.receiptNumber : "Payment receipt for your records."}
          </DialogDescription>
        </DialogHeader>
        {loading ? (
          <Skeleton className="h-64 w-full" />
        ) : receipt ? (
          <FeeReceiptDocument snapshot={receipt.receipt.snapshot} generatedAt={receipt.receipt.generatedAt} />
        ) : null}
        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Close
          </Button>
          <Button type="button" disabled={!receipt} onClick={onPrint}>
            <IconPrinter className="size-4" aria-hidden />
            Print / save PDF
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}