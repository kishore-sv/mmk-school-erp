"use client"

import { useEffect, useState } from "react"
import { IconRefresh } from "@tabler/icons-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { api } from "@/lib/api"
import { notifyApiFailure } from "@/lib/notify"

import { PlatformPaymentGatewaysCard } from "./platform-payment-gateways"

type PlatformSettings = {
  environment: string
  supportEmail: string
  supportPhone: string | null
  supportAvailability: string | null
  email: { provider: string; from: string; replyTo: string | null }
  storage: { provider: string; bucket: string; region: string }
  tenancy: {
    schoolAdminBaseDomain: string
    schoolPortalBaseDomain: string
    schoolAdminLocalPort: number
    schoolPortalLocalPort: number
  }
  security: {
    platformLoginRateLimitEnabled: boolean
    platformLoginAttemptLimit: number
    platformLoginAttemptWindowSeconds: number
    otpTtlSeconds: number
    lifecycleOtpRequired: boolean
  }
  notifications: {
    pushProvider: string
    outboxEnabled: boolean
    inlineDelivery: boolean
  }
  capabilities: Record<string, boolean>
}

function SettingRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col gap-1 border-b py-3 last:border-0 sm:flex-row sm:items-center sm:justify-between">
      <span className="text-muted-foreground text-sm">{label}</span>
      <span className="text-sm font-medium break-all sm:text-right">{value}</span>
    </div>
  )
}

function FlagRow({ label, enabled }: { label: string; enabled: boolean }) {
  return (
    <div className="flex items-center justify-between gap-3 border-b py-3 last:border-0">
      <span className="text-sm">{label}</span>
      <Badge variant={enabled ? "default" : "outline"}>{enabled ? "Enabled" : "Not enabled"}</Badge>
    </div>
  )
}

export function PlatformSettingsPage() {
  const [settings, setSettings] = useState<PlatformSettings | null>(null)
  const [loading, setLoading] = useState(true)

  async function load() {
    setLoading(true)
    try {
      setSettings(await api<PlatformSettings>("/settings"))
    } catch (caught) {
      notifyApiFailure(caught, "Platform settings could not be loaded")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void load()
  }, [])

  if (loading && !settings) {
    return (
      <div className="grid gap-4 lg:grid-cols-2">
        {Array.from({ length: 4 }).map((_, index) => (
          <Card key={index}>
            <CardHeader>
              <Skeleton className="h-5 w-32" />
            </CardHeader>
            <CardContent className="space-y-3">
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-3/4" />
            </CardContent>
          </Card>
        ))}
      </div>
    )
  }

  if (!settings) {
    return (
      <div className="rounded-xl border p-8">
        <p className="font-medium">Settings could not be loaded.</p>
      </div>
    )
  }

  const capabilityLabels: Record<string, string> = {
    multiFactorAuthentication: "Multi-factor authentication",
    passwordRecoveryEmail: "Password recovery email",
    billingAndInvoicing: "Billing and invoicing",
    perSchoolDatabase: "Separate database per school",
    schoolAdminImpersonation: "School admin impersonation",
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-end">
        <Button type="button" variant="outline" size="sm" disabled={loading} onClick={() => void load()}>
          <IconRefresh className="size-4" />
          Refresh
        </Button>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>General</CardTitle>
          </CardHeader>
          <CardContent>
            <SettingRow label="Environment" value={settings.environment} />
            <SettingRow label="Support email" value={settings.supportEmail} />
            {settings.supportPhone ? <SettingRow label="Support phone" value={settings.supportPhone} /> : null}
            {settings.supportAvailability ? (
              <SettingRow label="Support availability" value={settings.supportAvailability} />
            ) : null}
            <SettingRow label="Email provider" value={settings.email.provider} />
            <SettingRow label="From address" value={settings.email.from} />
            {settings.email.replyTo ? (
              <SettingRow label="Reply-to" value={settings.email.replyTo} />
            ) : null}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Tenancy and storage</CardTitle>
          </CardHeader>
          <CardContent>
            <SettingRow label="School admin domain" value={settings.tenancy.schoolAdminBaseDomain} />
            <SettingRow label="School portal domain" value={settings.tenancy.schoolPortalBaseDomain} />
            {settings.environment !== "production" ? (
              <>
                <SettingRow label="School admin local port" value={String(settings.tenancy.schoolAdminLocalPort)} />
                <SettingRow label="School portal local port" value={String(settings.tenancy.schoolPortalLocalPort)} />
              </>
            ) : null}
            <SettingRow label="Storage provider" value={settings.storage.provider} />
            <SettingRow label="Storage bucket" value={settings.storage.bucket} />
            <SettingRow label="Storage region" value={settings.storage.region} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Security</CardTitle>
          </CardHeader>
          <CardContent>
            <FlagRow label="Platform login rate limit" enabled={settings.security.platformLoginRateLimitEnabled} />
            <SettingRow
              label="Login attempt limit"
              value={`${settings.security.platformLoginAttemptLimit} per ${settings.security.platformLoginAttemptWindowSeconds}s`}
            />
            <SettingRow label="Lifecycle OTP TTL" value={`${settings.security.otpTtlSeconds} seconds`} />
            <FlagRow label="OTP for suspend and archive" enabled={settings.security.lifecycleOtpRequired} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Notifications</CardTitle>
          </CardHeader>
          <CardContent>
            <SettingRow label="Push provider" value={settings.notifications.pushProvider} />
            <FlagRow label="Notification outbox" enabled={settings.notifications.outboxEnabled} />
            <FlagRow label="Inline delivery" enabled={settings.notifications.inlineDelivery} />
          </CardContent>
        </Card>
      </div>

      <PlatformPaymentGatewaysCard />

      <Card>
        <CardHeader>
          <CardTitle>Platform capabilities</CardTitle>
        </CardHeader>
        <CardContent>
          {Object.entries(settings.capabilities).map(([key, enabled]) => (
            <FlagRow key={key} label={capabilityLabels[key] ?? key} enabled={enabled} />
          ))}
        </CardContent>
      </Card>

      <p className="text-muted-foreground text-sm">
        These values are read from the server environment. Change them in deployment configuration; they are not edited
        from this screen.
      </p>
    </div>
  )
}