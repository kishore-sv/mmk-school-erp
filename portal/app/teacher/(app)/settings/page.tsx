import { PortalSettingsView } from "@/features/settings/portal-settings-view"

export default function Page() {
  return (
    <PortalSettingsView
      role="teacher"
      title="Settings"
      description="Account security and portal sign-in for the teacher portal."
    />
  )
}