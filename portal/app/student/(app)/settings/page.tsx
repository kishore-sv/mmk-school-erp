import { PortalSettingsView } from "@/features/settings/portal-settings-view"

export default function Page() {
  return (
    <PortalSettingsView
      role="student"
      title="Settings"
      description="Account security and notification shortcuts for your student portal."
    />
  )
}