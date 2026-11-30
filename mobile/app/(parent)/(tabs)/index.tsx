import { DashboardScreen } from "../../../components/screens/portal-feature-screen"
import { useAuth } from "../../../hooks/use-auth"

export default function ParentDashboard() {
  const { user } = useAuth()
  const childName = user?.selectedStudent?.displayName
  return (
    <DashboardScreen
      title="Dashboard"
      schoolName={user?.schoolName ?? ""}
      subtitle={childName ? `Parent · ${childName}` : user?.displayName ?? "Parent"}
    />
  )
}