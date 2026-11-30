import { ModuleScreen } from "@/components/module-screen"
import { RoutesDirectory } from "@/features/transport-management/routes-directory"
import { navigation } from "@/lib/navigation"

const group = navigation.find((item) => item.href === "/transport-management")
const routes = group?.items.find((item) => item.href === "/transport-management/routes")

export default function TransportRoutesPage() {
  return (
    <ModuleScreen
      title={routes?.title ?? "Routes"}
      description="Manage bus routes, morning and afternoon schedules, and ordered stops with arrival times."
      crumbs={[
        { label: "Dashboard", href: "/dashboard" },
        { label: group?.title ?? "Transport Management" },
        { label: routes?.title ?? "Routes" },
      ]}
    >
      <RoutesDirectory />
    </ModuleScreen>
  )
}