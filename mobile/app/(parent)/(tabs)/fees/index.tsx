import { FeatureTabGate } from "../../../../components/navigation/feature-tab-gate"
import { PortalFeesScreen } from "../../../../components/fees/parent-fees-screen"

export default function ParentFeesScreenRoute() {
  return (
    <FeatureTabGate role="parent" href="/(parent)/(tabs)/fees" title="Fees">
      <PortalFeesScreen role="parent" />
    </FeatureTabGate>
  )
}
