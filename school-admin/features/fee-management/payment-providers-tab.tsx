"use client"

import { PaymentGatewaysSettings } from "@/features/settings-permissions/payment-gateways-settings"

/** Fee collections → Payment providers (same gateway UI as Settings). */
export function PaymentProvidersTab() {
  return <PaymentGatewaysSettings />
}