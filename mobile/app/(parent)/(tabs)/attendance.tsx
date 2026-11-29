import { View } from "react-native"

import { ChildSwitcher } from "../../../components/parent/child-switcher"
import { PortalFeatureScreen } from "../../../components/screens/portal-feature-screen"

export default function Page() {
  return (
    <View className="flex-1">
      <ChildSwitcher />
      <PortalFeatureScreen title="Attendance" description="Attendance for the selected child." />
    </View>
  )
}