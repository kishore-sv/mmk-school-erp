import { ModuleScreen } from "@/components/module-screen"
import { GradeWiseBusStudents } from "@/features/transport-management/grade-wise-bus-students"
import { navigation } from "@/lib/navigation"

const group = navigation.find((item) => item.href === "/transport-management")
const page = group?.items.find((item) => item.href === "/transport-management/grade-wise-bus-students")

export default function GradeWiseBusStudentsPage() {
  return (
    <ModuleScreen
      title={page?.title ?? "Grade-wise Bus Students"}
      description="Assign school transport routes and vehicles to students by academic year, grade and section."
      crumbs={[
        { label: "Dashboard", href: "/dashboard" },
        { label: group?.title ?? "Transport Management" },
        { label: page?.title ?? "Grade-wise Bus Students" },
      ]}
    >
      <GradeWiseBusStudents />
    </ModuleScreen>
  )
}