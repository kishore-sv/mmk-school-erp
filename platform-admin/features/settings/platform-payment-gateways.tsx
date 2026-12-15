"use client"

import { useCallback, useEffect, useState } from "react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { api } from "@/lib/api"
import { notifyApiFailure, notifySuccess } from "@/lib/notify"

type GatewayRow = {
  provider: "paytm" | "razorpay"
  enabled: boolean
  activeSchoolCount: number
  updatedAt: string | null
}

export function PlatformPaymentGatewaysCard() {
  const [gateways, setGateways] = useState<GatewayRow[]>([])
  const [pending, setPending] = useState(false)

  const load = useCallback(async () => {
    try {
      const res = await api<{ gateways: GatewayRow[] }>("/payment-gateways")
      setGateways(res.gateways)
    } catch (caught) {
      notifyApiFailure(caught, "Payment gateway settings could not be loaded")
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  async function toggle(provider: "paytm" | "razorpay", enabled: boolean) {
    setPending(true)
    try {
      await api(`/payment-gateways/${provider}`, {
        method: "PATCH",
        body: JSON.stringify({ enabled }),
      })
      notifySuccess(enabled ? `${provider} enabled for schools` : `${provider} disabled for schools`)
      await load()
    } catch (caught) {
      notifyApiFailure(caught, "Payment gateway could not be updated")
    } finally {
      setPending(false)
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Payment gateways</CardTitle>
        <CardDescription>
          Control which gateways schools may configure. School merchant secrets are never visible here.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {gateways.map((gateway) => (
          <div
            key={gateway.provider}
            className="flex flex-col gap-3 border-b pb-4 last:border-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
          >
            <div>
              <p className="font-medium capitalize">{gateway.provider}</p>
              <p className="text-muted-foreground text-sm">
                {gateway.activeSchoolCount} school{gateway.activeSchoolCount === 1 ? "" : "s"} with this gateway active
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Badge variant={gateway.enabled ? "default" : "outline"}>
                {gateway.enabled ? "Available" : "Disabled"}
              </Badge>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={pending}
                onClick={() => void toggle(gateway.provider, !gateway.enabled)}
              >
                {gateway.enabled ? "Disable" : "Enable"}
              </Button>
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  )
}