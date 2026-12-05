"use client"

import Image from "next/image"
import { useCallback, useEffect, useState } from "react"

import { StatusBadge } from "@/components/status-badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { api } from "@/lib/api"
import { notifyApiFailure, notifyError, notifySuccess } from "@/lib/notify"

import type { FeeProviderConfig } from "./fee-types"

export function PaymentProvidersTab() {
  const [providers, setProviders] = useState<FeeProviderConfig[]>([])
  const [pending, setPending] = useState(false)
  const [form, setForm] = useState({
    merchantId: "",
    merchantKey: "",
    websiteName: "WEBSTAGING",
    environment: "staging" as "staging" | "production",
  })

  const paytm = providers.find((p) => p.provider === "paytm")

  const loadProviders = useCallback(async () => {
    try {
      const res = await api<{ providers: FeeProviderConfig[] }>("/fees/payment-providers")
      setProviders(res.providers)
      const existing = res.providers.find((p) => p.provider === "paytm")
      if (existing?.merchantId) {
        setForm((f) => ({
          ...f,
          merchantId: existing.merchantId ?? "",
          environment: existing.environment as "staging" | "production",
          websiteName:
            (existing.settings as { websiteName?: string } | null)?.websiteName ?? f.websiteName,
        }))
      }
    } catch (error) {
      notifyApiFailure(error, "Payment providers could not be loaded.")
    }
  }, [])

  useEffect(() => {
    void loadProviders()
  }, [loadProviders])

  async function savePaytm() {
    if (!form.merchantId.trim()) {
      return
    }
    if (!form.merchantKey.trim() && !paytm) {
      notifyError("Merchant key required", "Enter the merchant key the first time you save Paytm credentials.")
      return
    }
    setPending(true)
    try {
      await api("/fees/payment-providers/paytm", {
        method: "POST",
        body: JSON.stringify({
          merchantId: form.merchantId.trim(),
          ...(form.merchantKey.trim() ? { merchantKey: form.merchantKey.trim() } : {}),
          websiteName: form.websiteName.trim() || undefined,
          environment: form.environment,
        }),
      })
      notifySuccess("Paytm configuration saved.")
      setForm((f) => ({ ...f, merchantKey: "" }))
      await loadProviders()
    } catch (error) {
      notifyApiFailure(error, "Paytm configuration could not be saved.")
    } finally {
      setPending(false)
    }
  }

  async function verifyPaytm() {
    setPending(true)
    try {
      const res = await api<{ verified: boolean }>("/fees/payment-providers/paytm/verify", { method: "POST" })
      if (res.verified) {
        notifySuccess("Paytm credentials verified.")
      } else {
        notifyApiFailure(new Error("Verification failed."), "Paytm could not be verified.")
      }
      await loadProviders()
    } catch (error) {
      notifyApiFailure(error, "Verification request failed.")
    } finally {
      setPending(false)
    }
  }

  async function toggleActive(active: boolean) {
    setPending(true)
    try {
      await api("/fees/payment-providers/paytm", {
        method: "PATCH",
        body: JSON.stringify({ active }),
      })
      notifySuccess(active ? "Paytm is now active for online collections." : "Paytm deactivated.")
      await loadProviders()
    } catch (error) {
      notifyApiFailure(error, "Provider status could not be updated.")
    } finally {
      setPending(false)
    }
  }

  return (
    <div className="space-y-4">
      <p className="text-muted-foreground text-sm">
        Configure a payment gateway for parent online payments. Offline collections are recorded from the Collections
        page.
      </p>

      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-start gap-4">
            <Image
              src="/payment-providers/paytm-pg.png"
              alt="Paytm Payment Gateway"
              width={120}
              height={48}
              className="h-12 w-auto object-contain"
            />
            <div>
              <CardTitle className="text-base">Paytm Payment Gateway</CardTitle>
              <CardDescription>
                Merchant credentials are encrypted at rest. Only a masked key is shown after saving.
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {paytm ? (
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <span className="text-muted-foreground">Status:</span>
              <StatusBadge value={paytm.status} />
              {paytm.lastVerifiedAt ? (
                <span className="text-muted-foreground">
                  Last verified {new Date(paytm.lastVerifiedAt).toLocaleString("en-IN")}
                </span>
              ) : null}
            </div>
          ) : null}

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="paytm-mid">Merchant ID</Label>
              <Input
                id="paytm-mid"
                value={form.merchantId}
                onChange={(e) => setForm((f) => ({ ...f, merchantId: e.target.value }))}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="paytm-env">Environment</Label>
              <select
                id="paytm-env"
                className="border-input bg-background h-9 w-full rounded-md border px-3 text-sm"
                value={form.environment}
                onChange={(e) => setForm((f) => ({ ...f, environment: e.target.value as "staging" | "production" }))}
              >
                <option value="staging">Staging</option>
                <option value="production">Production</option>
              </select>
            </div>
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="paytm-key">Merchant key</Label>
              <Input
                id="paytm-key"
                type="password"
                autoComplete="off"
                placeholder={paytm?.maskedMerchantKey ? "Saved - enter only to replace" : ""}
                value={form.merchantKey}
                onChange={(e) => setForm((f) => ({ ...f, merchantKey: e.target.value }))}
              />
            </div>
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="paytm-website">Website name</Label>
              <Input
                id="paytm-website"
                value={form.websiteName}
                onChange={(e) => setForm((f) => ({ ...f, websiteName: e.target.value }))}
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button type="button" disabled={pending} onClick={() => void savePaytm()}>
              Save configuration
            </Button>
            <Button type="button" variant="outline" disabled={pending || !paytm} onClick={() => void verifyPaytm()}>
              Verify credentials
            </Button>
            {paytm?.status === "active" ? (
              <Button type="button" variant="outline" disabled={pending} onClick={() => void toggleActive(false)}>
                Deactivate
              </Button>
            ) : (
              <Button type="button" variant="outline" disabled={pending || !paytm} onClick={() => void toggleActive(true)}>
                Activate for online payments
              </Button>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}