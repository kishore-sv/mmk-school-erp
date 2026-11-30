import { PortalExamsView } from "@/features/exams/portal-exams-view"

export default function Page() {
  return (
    <PortalExamsView
      role="student"
      title="Exams & results"
      description="Published examination results for the current academic year."
    />
  )
}