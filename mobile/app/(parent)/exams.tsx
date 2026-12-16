import { useLocalSearchParams } from "expo-router"

import { PortalExamsScreen } from "../../components/exams/portal-exams-screen"

export default function Page() {
  const { examinationId, tab } = useLocalSearchParams<{ examinationId?: string | string[]; tab?: string | string[] }>()
  const initial =
    typeof examinationId === "string" ? examinationId : Array.isArray(examinationId) ? examinationId[0] : undefined
  const initialTab = typeof tab === "string" ? tab : Array.isArray(tab) ? tab[0] : undefined

  return (
    <PortalExamsScreen
      role="parent"
      showBack
      initialExaminationId={initial}
      initialTab={initialTab}
      subtitle="Published results for the selected child."
    />
  )
}