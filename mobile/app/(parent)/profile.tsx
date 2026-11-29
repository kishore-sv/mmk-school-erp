import { View } from "react-native"

import { ChildSwitcher } from "../../components/parent/child-switcher"
import { PortalFeatureScreen } from "../../components/screens/portal-feature-screen"

export default function Page() {
  return (
    <View className="flex-1">
      <ChildSwitcher />
      <PortalFeatureScreen title="Child profile" description="Profile for the selected linked child." showBack />
    </View>
  )
}