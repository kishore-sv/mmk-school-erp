import { PortalSettingsView } from "@/features/settings/portal-settings-view"

export default function Page() {
  return (
    <PortalSettingsView
      role="parent"
      title="Settings"
      description="Account security, active child profile, and notification shortcuts."
    />
  )
}