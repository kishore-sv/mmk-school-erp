import { View } from "react-native"

import { ChildSwitcher } from "../../../components/parent/child-switcher"
import { DashboardScreen } from "../../../components/screens/portal-feature-screen"
import { useAuth } from "../../../hooks/use-auth"

export default function ParentDashboard() {
  const { user } = useAuth()
  const childName = user?.selectedStudent?.displayName
  return (
    <View className="flex-1 bg-background">
      <ChildSwitcher />
      <View className="flex-1">
        <DashboardScreen
          title="Dashboard"
          schoolName={user?.schoolName ?? ""}
          subtitle={childName ? `Parent · ${childName}` : user?.displayName ?? "Parent"}
        />
      </View>
    </View>
  )
}