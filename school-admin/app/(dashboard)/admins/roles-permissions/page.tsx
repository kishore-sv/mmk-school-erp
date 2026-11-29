import { ModuleScreen } from "@/components/module-screen"
import { RolesPermissionsManager } from "@/features/admin-management/roles-permissions-manager"

export default function RolesPermissionsPage() {
  return (
    <ModuleScreen
      title="Roles & permissions"
      description="Create custom administrator roles and configure page-level read, write, and sensitive action permissions."
      crumbs={[{ label: "Dashboard", href: "/dashboard" }, { label: "Admins" }, { label: "Roles & permissions" }]}
    >
      <RolesPermissionsManager />
    </ModuleScreen>
  )
}