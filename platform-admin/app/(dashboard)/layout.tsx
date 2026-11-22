import { AppSidebar } from "@/components/app-sidebar"
import { DashboardShell } from "@/components/dashboard-shell"
import { serverApi } from "@/lib/server-api"
import type { PlatformUser } from "@/types/platform"

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const { user } = await serverApi<{ user: PlatformUser }>("/auth/me")
  return <DashboardShell sidebar={<AppSidebar user={user} />}>{children}</DashboardShell>
}
