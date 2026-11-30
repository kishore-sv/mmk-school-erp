import { ModuleScreen } from "@/components/module-screen"
import { VehiclesDirectory } from "@/features/transport-management/vehicles-directory"
import { navigation } from "@/lib/navigation"

const group = navigation.find((item) => item.href === "/transport-management")
const vehicles = group?.items.find((item) => item.href === "/transport-management/vehicles")

export default function TransportVehiclesPage() {
  return (
    <ModuleScreen
      title={vehicles?.title ?? "Vehicles"}
      description="Register school buses, vans, and mini buses. Assign active vehicles to routes."
      crumbs={[
        { label: "Dashboard", href: "/dashboard" },
        { label: group?.title ?? "Transport Management" },
        { label: vehicles?.title ?? "Vehicles" },
      ]}
    >
      <VehiclesDirectory />
    </ModuleScreen>
  )
}