import { DashboardScreen } from "../../../components/screens/portal-feature-screen"
import { useAuth } from "../../../hooks/use-auth"

export default function TeacherDashboard() {
  const { user } = useAuth()
  return (
    <DashboardScreen
      title="Dashboard"
      schoolName={user?.schoolName ?? ""}
      subtitle={user?.displayName ?? "Teacher"}
    />
  )
}