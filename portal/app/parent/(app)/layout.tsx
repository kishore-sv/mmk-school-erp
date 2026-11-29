import { PortalRoleLayout } from "@/components/portal-role-layout"
import { ParentSidebar } from "@/components/parent/parent-sidebar"

export default function Layout({ children }: { children: React.ReactNode }) {
  return <PortalRoleLayout sidebar={<ParentSidebar />}>{children}</PortalRoleLayout>
}
