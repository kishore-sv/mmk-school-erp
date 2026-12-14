import { privateAppMetadata } from "@/lib/seo/portal-metadata"
import { PortalRoleLayout } from "@/components/portal-role-layout"
import { StudentSidebar } from "@/components/student/student-sidebar"

export const metadata = privateAppMetadata

export default function Layout({ children }: { children: React.ReactNode }) {
  return <PortalRoleLayout sidebar={<StudentSidebar />}>{children}</PortalRoleLayout>
}
