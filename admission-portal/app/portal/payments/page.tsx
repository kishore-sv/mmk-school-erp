"use client"

import { useEffect, useState } from "react"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { StatusBadge } from "@/components/status-badge"
import { schoolApi } from "@/lib/api"
import { formatDisplayDate } from "@/lib/format-display-date"

type PaymentItem = {
  id: string
  applicationNumber: string
  studentName: string
  amountPaise: number
  status: string
  transactionRef: string
  paymentDate: string
}

function formatInr(paise: number): string {
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" }).format(paise / 100)
}

export default function PaymentsPage() {
  const [items, setItems] = useState<PaymentItem[]>([])

  useEffect(() => {
    schoolApi<{ items: PaymentItem[] }>("/admissions/applicant/payments")
      .then((data) => setItems(data.items))
      .catch(() => setItems([]))
  }, [])

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold tracking-tight">My Payments</h1>
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Application fees</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {items.length === 0 ? <p className="text-muted-foreground text-sm">No payment records yet.</p> : null}
          {items.map((item) => (
            <div key={item.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3">
              <div>
                <p className="font-medium">
                  {item.studentName} · {item.applicationNumber}
                </p>
                <p className="text-muted-foreground text-xs">
                  {formatInr(item.amountPaise)} · {item.transactionRef} · {formatDisplayDate(item.paymentDate)}
                </p>
              </div>
              <StatusBadge value={item.status} />
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  )
}