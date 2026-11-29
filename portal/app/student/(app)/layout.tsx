import { PortalRoleLayout } from "@/components/portal-role-layout"
import { StudentSidebar } from "@/components/student/student-sidebar"

export default function Layout({ children }: { children: React.ReactNode }) {
  return <PortalRoleLayout sidebar={<StudentSidebar />}>{children}</PortalRoleLayout>
}
