import { PortalRoleLayout } from "@/components/portal-role-layout"
import { TeacherSidebar } from "@/components/teacher/teacher-sidebar"
import { privateAppMetadata } from "@/lib/seo/portal-metadata"

export const metadata = privateAppMetadata

export default function Layout({ children }: { children: React.ReactNode }) {
  return <PortalRoleLayout sidebar={<TeacherSidebar />}>{children}</PortalRoleLayout>
}
