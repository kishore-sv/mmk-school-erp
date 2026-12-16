import { useLocalSearchParams } from "expo-router"

import { PortalExamsScreen } from "../../../components/exams/portal-exams-screen"

export default function Page() {
  const { examinationId, tab } = useLocalSearchParams<{ examinationId?: string | string[]; tab?: string | string[] }>()
  const initial =
    typeof examinationId === "string" ? examinationId : Array.isArray(examinationId) ? examinationId[0] : undefined
  const initialTab = typeof tab === "string" ? tab : Array.isArray(tab) ? tab[0] : undefined

  return (
    <PortalExamsScreen
      role="student"
      initialExaminationId={initial}
      initialTab={initialTab}
      subtitle="Published examination results only - draft marks are never shown."
    />
  )
}