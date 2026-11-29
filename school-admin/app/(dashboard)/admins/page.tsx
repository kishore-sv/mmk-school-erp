import { ModuleScreen } from "@/components/module-screen"
import { AdminDirectory } from "@/features/admin-management/admin-directory"

export default function AdminDirectoryPage() {
  return (
    <ModuleScreen
      title="Admin directory"
      description="Manage school administrators, accounts, roles and access permissions."
      crumbs={[{ label: "Dashboard", href: "/dashboard" }, { label: "Admins" }, { label: "Admin directory" }]}
    >
      <AdminDirectory />
    </ModuleScreen>
  )
}