import { useLocalSearchParams } from "expo-router"

import { PortalExamsScreen } from "../../../components/exams/portal-exams-screen"

export default function Page() {
  const { examinationId } = useLocalSearchParams<{ examinationId?: string | string[] }>()
  const initial =
    typeof examinationId === "string" ? examinationId : Array.isArray(examinationId) ? examinationId[0] : undefined

  return (
    <PortalExamsScreen
      role="student"
      initialExaminationId={initial}
      subtitle="Published examination results only — draft marks are never shown."
    />
  )
}