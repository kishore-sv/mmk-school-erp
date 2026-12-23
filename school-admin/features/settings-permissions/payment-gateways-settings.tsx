"use client"

import Image from "next/image"
import { useCallback, useEffect, useState } from "react"

import { StatusBadge } from "@/components/status-badge"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { api } from "@/lib/api"
import { notifyApiFailure, notifyError, notifySuccess } from "@/lib/notify"

import type { FeeProviderConfig } from "../fee-management/fee-types"

type ProviderId = "paytm" | "razorpay"

const PROVIDER_ORDER: ProviderId[] = ["razorpay", "paytm"]

function resolveFocusedProvider(
  res: {
    activeProvider: ProviderId | null
    globallyEnabledProviders: ProviderId[]
    providers: FeeProviderConfig[]
  },
  current: ProviderId | null,
): ProviderId {
  if (res.activeProvider) {
    return res.activeProvider
  }
  if (current && res.globallyEnabledProviders.includes(current)) {
    return current
  }
  const configured = PROVIDER_ORDER.find((id) => res.providers.some((p) => p.provider === id))
  if (configured) {
    return configured
  }
  return PROVIDER_ORDER.find((id) => res.globallyEnabledProviders.includes(id)) ?? "razorpay"
}

function providersForSelect(globallyEnabled: ProviderId[], active: ProviderId | null): ProviderId[] {
  const enabled = PROVIDER_ORDER.filter((id) => globallyEnabled.includes(id))
  if (active && enabled.includes(active)) {
    return [active, ...enabled.filter((id) => id !== active)]
  }
  return enabled
}

export function PaymentGatewaysSettings() {
  const [providers, setProviders] = useState<FeeProviderConfig[]>([])
  const [activeProvider, setActiveProvider] = useState<ProviderId | null>(null)
  const [globallyEnabled, setGloballyEnabled] = useState<ProviderId[]>([])
  const [pending, setPending] = useState(false)
  const [activateTarget, setActivateTarget] = useState<ProviderId | null>(null)
  const [switchSelection, setSwitchSelection] = useState<ProviderId | null>(null)
  const [configTab, setConfigTab] = useState<ProviderId | null>(null)
  const [paytmForm, setPaytmForm] = useState({
    merchantId: "",
    merchantKey: "",
    websiteName: "WEBSTAGING",
    environment: "staging" as "staging" | "production",
  })
  const [razorpayForm, setRazorpayForm] = useState({
    keyId: "",
    keySecret: "",
    webhookSecret: "",
    environment: "staging" as "staging" | "production",
  })

  const paytm = providers.find((p) => p.provider === "paytm")
  const razorpay = providers.find((p) => p.provider === "razorpay")

  const loadProviders = useCallback(async () => {
    try {
      const res = await api<{
        providers: FeeProviderConfig[]
        activeProvider: ProviderId | null
        globallyEnabledProviders: ProviderId[]
      }>("/fees/payment-providers")
      setProviders(res.providers)
      setActiveProvider(res.activeProvider)
      setGloballyEnabled(res.globallyEnabledProviders)
      setSwitchSelection((prev) => resolveFocusedProvider(res, prev))
      setConfigTab((prev) => resolveFocusedProvider(res, prev))
      const existingPaytm = res.providers.find((p) => p.provider === "paytm")
      if (existingPaytm?.merchantId) {
        setPaytmForm((f) => ({
          ...f,
          merchantId: existingPaytm.merchantId ?? "",
          environment: existingPaytm.environment as "staging" | "production",
          websiteName:
            (existingPaytm.settings as { websiteName?: string } | null)?.websiteName ?? f.websiteName,
        }))
      }
      const existingRazorpay = res.providers.find((p) => p.provider === "razorpay")
      if (existingRazorpay?.merchantId) {
        setRazorpayForm((f) => ({
          ...f,
          keyId: existingRazorpay.merchantId ?? "",
          environment: existingRazorpay.environment as "staging" | "production",
        }))
      }
    } catch (error) {
      notifyApiFailure(error, "Payment gateways could not be loaded.")
    }
  }, [])

  useEffect(() => {
    void loadProviders()
  }, [loadProviders])

  async function savePaytm() {
    if (!paytmForm.merchantId.trim()) return
    if (!paytmForm.merchantKey.trim() && !paytm) {
      notifyError("Merchant key required", "Enter the merchant key the first time you save Paytm credentials.")
      return
    }
    setPending(true)
    try {
      await api("/fees/payment-providers/paytm", {
        method: "POST",
        body: JSON.stringify({
          merchantId: paytmForm.merchantId.trim(),
          ...(paytmForm.merchantKey.trim() ? { merchantKey: paytmForm.merchantKey.trim() } : {}),
          websiteName: paytmForm.websiteName.trim() || undefined,
          environment: paytmForm.environment,
        }),
      })
      notifySuccess("Paytm configuration saved.")
      setPaytmForm((f) => ({ ...f, merchantKey: "" }))
      await loadProviders()
    } catch (error) {
      notifyApiFailure(error, "Paytm configuration could not be saved.")
    } finally {
      setPending(false)
    }
  }

  async function saveRazorpay() {
    if (!razorpayForm.keyId.trim()) return
    if (!razorpayForm.keySecret.trim() && !razorpay) {
      notifyError("Key secret required", "Enter the key secret the first time you save Razorpay credentials.")
      return
    }
    setPending(true)
    try {
      await api("/fees/payment-providers/razorpay", {
        method: "POST",
        body: JSON.stringify({
          keyId: razorpayForm.keyId.trim(),
          ...(razorpayForm.keySecret.trim() ? { keySecret: razorpayForm.keySecret.trim() } : {}),
          ...(razorpayForm.webhookSecret.trim() ? { webhookSecret: razorpayForm.webhookSecret.trim() } : {}),
          environment: razorpayForm.environment,
        }),
      })
      notifySuccess("Razorpay configuration saved.")
      setRazorpayForm((f) => ({ ...f, keySecret: "", webhookSecret: "" }))
      await loadProviders()
    } catch (error) {
      notifyApiFailure(error, "Razorpay configuration could not be saved.")
    } finally {
      setPending(false)
    }
  }

  async function verifyProvider(provider: ProviderId) {
    setPending(true)
    try {
      const res = await api<{ verified: boolean }>(`/fees/payment-providers/${provider}/verify`, { method: "POST" })
      if (res.verified) {
        notifySuccess(`${provider === "paytm" ? "Paytm" : "Razorpay"} credentials verified.`)
      } else {
        notifyApiFailure(new Error("Verification failed."), "Credentials could not be verified.")
      }
      await loadProviders()
    } catch (error) {
      notifyApiFailure(error, "Verification request failed.")
    } finally {
      setPending(false)
    }
  }

  async function setActive(provider: ProviderId, active: boolean) {
    setPending(true)
    try {
      await api(`/fees/payment-providers/${provider}`, {
        method: "PATCH",
        body: JSON.stringify({ active }),
      })
      notifySuccess(
        active
          ? `${provider === "paytm" ? "Paytm" : "Razorpay"} is now active for new online payments.`
          : "Payment gateway deactivated.",
      )
      await loadProviders()
    } catch (error) {
      notifyApiFailure(error, "Provider status could not be updated.")
    } finally {
      setPending(false)
      setActivateTarget(null)
    }
  }

  function providerEnabledOnPlatform(provider: ProviderId) {
    return globallyEnabled.includes(provider)
  }

  function focusProvider(provider: ProviderId) {
    setConfigTab(provider)
    setSwitchSelection(provider)
  }

  function requestActivateProvider(provider: ProviderId) {
    if (provider === activeProvider) {
      return
    }
    const row = providers.find((p) => p.provider === provider)
    if (!row) {
      notifyError(
        "Not configured",
        `Save ${provider === "paytm" ? "Paytm" : "Razorpay"} credentials below, then activate this gateway.`,
      )
      return
    }
    setActivateTarget(provider)
  }

  return (
    <div className="space-y-6">
      <p className="text-muted-foreground text-sm">
        Choose one gateway for new fee and admission payments. Existing pending orders keep the provider they were
        created with. Only one gateway can be active at a time.
      </p>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Active payment gateway</CardTitle>
          <CardDescription>
            Parents and applicants use this provider for new online payments. Switching does not affect in-flight orders.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4 sm:flex-row sm:flex-wrap sm:items-end">
          <div className="min-w-[12rem] flex-1 space-y-2">
            <Label htmlFor="active-gateway-select">Configure gateway</Label>
            <select
              id="active-gateway-select"
              className="border-input bg-background h-9 w-full max-w-md rounded-md border px-3 text-sm"
              value={switchSelection ?? ""}
              disabled={switchSelection === null}
              onChange={(e) => focusProvider(e.target.value as ProviderId)}
            >
              {providersForSelect(globallyEnabled, activeProvider).map((id) => (
                <option key={id} value={id}>
                  {id === "paytm" ? "Paytm Payment Gateway" : "Razorpay"}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-sm">
            {activeProvider ? (
              <span>
                Currently active: <span className="font-medium capitalize">{activeProvider}</span>
              </span>
            ) : (
              <span className="text-destructive">No gateway is active.</span>
            )}
            {switchSelection && switchSelection !== activeProvider ? (
              <Button
                type="button"
                size="sm"
                variant="secondary"
                disabled={pending}
                onClick={() => requestActivateProvider(switchSelection)}
              >
                Use {switchSelection === "paytm" ? "Paytm" : "Razorpay"}
              </Button>
            ) : null}
          </div>
        </CardContent>
      </Card>

      <div className="flex flex-wrap gap-2 border-b pb-2">
        {providersForSelect(globallyEnabled, activeProvider)
          .filter((id) => providerEnabledOnPlatform(id))
          .map((id) => (
            <Button
              key={id}
              type="button"
              size="sm"
              variant={configTab === id ? "default" : "outline"}
              onClick={() => focusProvider(id)}
            >
              {id === "paytm" ? "Paytm" : "Razorpay"}
              {activeProvider === id ? " · Active" : ""}
            </Button>
          ))}
      </div>

      {configTab === "paytm" ? (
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
              <CardDescription>Merchant ID, merchant key, and website name (for example WEBSTAGING).</CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {!providerEnabledOnPlatform("paytm") ? (
            <p className="text-muted-foreground text-sm">Paytm is disabled by platform administration.</p>
          ) : (
            <>
              {paytm ? (
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  <span className="text-muted-foreground">Status:</span>
                  <StatusBadge value={paytm.status} />
                  {paytm.status === "active" && activeProvider === "paytm" ? (
                    <span className="text-muted-foreground">(active for new payments)</span>
                  ) : null}
                </div>
              ) : null}
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="paytm-mid">Merchant ID</Label>
                  <Input
                    id="paytm-mid"
                    value={paytmForm.merchantId}
                    onChange={(e) => setPaytmForm((f) => ({ ...f, merchantId: e.target.value }))}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="paytm-env">Environment</Label>
                  <select
                    id="paytm-env"
                    className="border-input bg-background h-9 w-full rounded-md border px-3 text-sm"
                    value={paytmForm.environment}
                    onChange={(e) =>
                      setPaytmForm((f) => ({ ...f, environment: e.target.value as "staging" | "production" }))
                    }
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
                    placeholder={paytm?.maskedMerchantKey ? "Saved – enter only to replace" : ""}
                    value={paytmForm.merchantKey}
                    onChange={(e) => setPaytmForm((f) => ({ ...f, merchantKey: e.target.value }))}
                  />
                </div>
                <div className="space-y-2 sm:col-span-2">
                  <Label htmlFor="paytm-website">Website name</Label>
                  <Input
                    id="paytm-website"
                    value={paytmForm.websiteName}
                    onChange={(e) => setPaytmForm((f) => ({ ...f, websiteName: e.target.value }))}
                  />
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button type="button" disabled={pending} onClick={() => void savePaytm()}>
                  Save configuration
                </Button>
                <Button type="button" variant="outline" disabled={pending || !paytm} onClick={() => void verifyProvider("paytm")}>
                  Verify credentials
                </Button>
                {paytm?.status === "active" ? (
                  <Button type="button" variant="outline" disabled={pending} onClick={() => void setActive("paytm", false)}>
                    Deactivate
                  </Button>
                ) : (
                  <Button
                    type="button"
                    variant="outline"
                    disabled={pending || !paytm}
                    onClick={() => setActivateTarget("paytm")}
                  >
                    Activate for online payments
                  </Button>
                )}
              </div>
            </>
          )}
        </CardContent>
      </Card>
      ) : null}

      {configTab === "razorpay" ? (
      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-start gap-4">
            <Image
              src="/payment-providers/razorpay.png"
              alt="Razorpay"
              width={140}
              height={40}
              className="h-10 w-auto object-contain"
            />
            <div>
              <CardTitle className="text-base">Razorpay</CardTitle>
              <CardDescription>
                Key ID, key secret, and webhook secret for school-admin webhook URL verification. Secrets are encrypted at
                rest.
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {!providerEnabledOnPlatform("razorpay") ? (
            <p className="text-muted-foreground text-sm">Razorpay is disabled by platform administration.</p>
          ) : (
            <>
              {razorpay ? (
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  <span className="text-muted-foreground">Status:</span>
                  <StatusBadge value={razorpay.status} />
                  {razorpay.status === "active" && activeProvider === "razorpay" ? (
                    <span className="text-muted-foreground">(active for new payments)</span>
                  ) : null}
                </div>
              ) : null}
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="rzp-key-id">Key ID</Label>
                  <Input
                    id="rzp-key-id"
                    value={razorpayForm.keyId}
                    onChange={(e) => setRazorpayForm((f) => ({ ...f, keyId: e.target.value }))}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="rzp-env">Environment</Label>
                  <select
                    id="rzp-env"
                    className="border-input bg-background h-9 w-full rounded-md border px-3 text-sm"
                    value={razorpayForm.environment}
                    onChange={(e) =>
                      setRazorpayForm((f) => ({ ...f, environment: e.target.value as "staging" | "production" }))
                    }
                  >
                    <option value="staging">Test</option>
                    <option value="production">Live</option>
                  </select>
                </div>
                <div className="space-y-2 sm:col-span-2">
                  <Label htmlFor="rzp-secret">Key secret</Label>
                  <Input
                    id="rzp-secret"
                    type="password"
                    autoComplete="off"
                    placeholder={razorpay?.maskedMerchantKey ? "Saved – enter only to replace" : ""}
                    value={razorpayForm.keySecret}
                    onChange={(e) => setRazorpayForm((f) => ({ ...f, keySecret: e.target.value }))}
                  />
                </div>
                <div className="space-y-2 sm:col-span-2">
                  <Label htmlFor="rzp-webhook">Webhook secret</Label>
                  <Input
                    id="rzp-webhook"
                    type="password"
                    autoComplete="off"
                    placeholder="From Razorpay dashboard webhook settings"
                    value={razorpayForm.webhookSecret}
                    onChange={(e) => setRazorpayForm((f) => ({ ...f, webhookSecret: e.target.value }))}
                  />
                </div>
              </div>
              <p className="text-muted-foreground text-xs">
                Fee webhook URL (school-admin host):{" "}
                <code className="text-xs">/v1/school/fees/webhooks/razorpay/callback</code>
              </p>
              <div className="flex flex-wrap gap-2">
                <Button type="button" disabled={pending} onClick={() => void saveRazorpay()}>
                  Save configuration
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  disabled={pending || !razorpay}
                  onClick={() => void verifyProvider("razorpay")}
                >
                  Verify credentials
                </Button>
                {razorpay?.status === "active" ? (
                  <Button type="button" variant="outline" disabled={pending} onClick={() => void setActive("razorpay", false)}>
                    Deactivate
                  </Button>
                ) : (
                  <Button
                    type="button"
                    variant="outline"
                    disabled={pending || !razorpay}
                    onClick={() => setActivateTarget("razorpay")}
                  >
                    Activate for online payments
                  </Button>
                )}
              </div>
            </>
          )}
        </CardContent>
      </Card>
      ) : null}

      <AlertDialog
        open={activateTarget !== null}
        onOpenChange={(open) => {
          if (!open) {
            setActivateTarget(null)
          }
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Activate {activateTarget === "paytm" ? "Paytm" : "Razorpay"}?</AlertDialogTitle>
            <AlertDialogDescription>
              New fee and admission payments will use this gateway. Pending orders started with another provider are not
              changed. Existing payment records are preserved.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => activateTarget && void setActive(activateTarget, true)}
            >
              Activate
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}