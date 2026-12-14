import { PortalRoleLayout } from "@/components/portal-role-layout"
import { ParentSidebar } from "@/components/parent/parent-sidebar"
import { privateAppMetadata } from "@/lib/seo/portal-metadata"

export const metadata = privateAppMetadata

export default function Layout({ children }: { children: React.ReactNode }) {
  return <PortalRoleLayout sidebar={<ParentSidebar />}>{children}</PortalRoleLayout>
}
