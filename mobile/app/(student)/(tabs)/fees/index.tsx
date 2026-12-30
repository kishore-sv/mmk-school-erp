import { FeatureTabGate } from "../../../../components/navigation/feature-tab-gate"
import { PortalFeesScreen } from "../../../../components/fees/parent-fees-screen"

export default function StudentFeesScreenRoute() {
  return (
    <FeatureTabGate role="student" href="/(student)/(tabs)/fees" title="Fees">
      <PortalFeesScreen role="student" />
    </FeatureTabGate>
  )
}
