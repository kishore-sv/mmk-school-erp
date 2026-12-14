import type { ResolvedSchool } from "../../../middleware/tenant-host"
import type { EffectivePermissions } from "../authorization/authorization.service"
import * as academicYears from "../academic-years/academic-years.service"
import { getDashboardOperations } from "./dashboard-operations.service"
import * as grades from "../grades/grades.service"
import * as profile from "../profile/profile.service"
import * as sections from "../sections/sections.service"
import * as shifts from "../shifts/shifts.service"
import * as subjects from "../subjects/subjects.service"
import * as workingDays from "../working-days/working-days.service"

export async function getDashboardSummary(school: ResolvedSchool, permissions: EffectivePermissions) {
  const [schoolProfile, years, gradeList, subjectList, shiftList, days] = await Promise.all([
    profile.getSchoolProfile(school),
    academicYears.listAcademicYears(school),
    grades.listGrades(school),
    subjects.listSubjects(school),
    shifts.listShifts(school),
    workingDays.listWorkingDays(school),
  ])

  const activeYear = years.find((year) => year.status === "active") ?? null
  let sectionCount = 0
  if (activeYear) {
    const sectionList = await sections.listSections(school, activeYear.id)
    sectionCount = sectionList.length
  }

  const activeYearSlice = activeYear
    ? { id: activeYear.id, name: activeYear.name, code: activeYear.code, status: activeYear.status }
    : null

  const operations = await getDashboardOperations(school, permissions, activeYearSlice?.id ?? null)

  return {
    profile: {
      name: schoolProfile.name,
      schoolCode: schoolProfile.schoolCode,
      logoUrl: schoolProfile.logoUrl,
    },
    activeYear: activeYearSlice,
    gradeCount: gradeList.length,
    sectionCount,
    subjectCount: subjectList.length,
    shiftCount: shiftList.length,
    workingDayCount: days.filter((day) => day.isWorking).length,
    operations,
  }
}