import { PortalProfileScreen } from "../../components/profile/portal-profile-screen"

export default function ParentProfileScreen() {
  return (
    <PortalProfileScreen
      title="Child profile"
      description="Class and enrollment details for the selected child."
      showBack
    />
  )
}