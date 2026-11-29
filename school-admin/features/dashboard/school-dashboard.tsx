"use client"

import Link from "next/link"
import { useEffect, useMemo, useState } from "react"

import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { useAuthorization } from "@/components/authorization-provider"
import { api } from "@/lib/api"
import { notifyApiFailure } from "@/lib/notify"
import { IconChevronDown, IconCircleCheck, IconCircleDashed } from "@tabler/icons-react"

type AcademicYear = { id: string; name: string; code: string; status: string }
type Profile = { name: string; schoolCode: string; logoUrl: string | null }

type Summary = {
  profile: Profile | null
  activeYear: AcademicYear | null
  gradeCount: number
  sectionCount: number
  subjectCount: number
  shiftCount: number
  workingDayCount: number
}

export function SchoolDashboard() {
  const { canRead } = useAuthorization()
  const [loading, setLoading] = useState(true)
  const [checklistOpen, setChecklistOpen] = useState(true)
  const [checklistDefaultApplied, setChecklistDefaultApplied] = useState(false)
  const [summary, setSummary] = useState<Summary>({
    profile: null,
    activeYear: null,
    gradeCount: 0,
    sectionCount: 0,
    subjectCount: 0,
    shiftCount: 0,
    workingDayCount: 0,
  })

  useEffect(() => {
    void (async () => {
      setLoading(true)
      try {
        const { summary: data } = await api<{ summary: Summary }>("/dashboard/summary")
        setSummary(data)
      } catch (caught) {
        notifyApiFailure(caught, "Dashboard could not be loaded")
      } finally {
        setLoading(false)
      }
    })()
  }, [])

  const checklist = useMemo(() => {
    const { activeYear, gradeCount, sectionCount, subjectCount, shiftCount, workingDayCount } = summary
    return [
      {
        label: "Active academic year",
        done: activeYear !== null,
        href: "/school-setup/academic-years",
        hint: activeYear ? `${activeYear.name} (${activeYear.code})` : "Set one year as active",
      },
      {
        label: "School shifts",
        done: shiftCount > 0,
        href: "/school-setup/shifts",
        hint: shiftCount > 0 ? `${shiftCount} shift${shiftCount === 1 ? "" : "s"}` : "Define at least one shift",
      },
      {
        label: "Working week",
        done: workingDayCount > 0,
        href: "/school-setup/working-days",
        hint:
          workingDayCount > 0
            ? `${workingDayCount} working day${workingDayCount === 1 ? "" : "s"} per week`
            : "Choose which days the school operates",
      },
      {
        label: "Grades (classes)",
        done: gradeCount > 0,
        href: "/academic-management/classes",
        hint: gradeCount > 0 ? `${gradeCount} grade${gradeCount === 1 ? "" : "s"}` : "Add class levels",
      },
      {
        label: "Sections",
        done: sectionCount > 0,
        href: "/academic-management/classes",
        hint: sectionCount > 0 ? `${sectionCount} section${sectionCount === 1 ? "" : "s"}` : "Needs an active year",
      },
      {
        label: "Subject catalogue",
        done: subjectCount > 0,
        href: "/academic-management/subjects",
        hint: subjectCount > 0 ? `${subjectCount} subject${subjectCount === 1 ? "" : "s"}` : "Add subjects",
      },
    ]
  }, [summary])

  const setupComplete = checklist.every((item) => item.done)
  const completedStepCount = checklist.filter((item) => item.done).length

  useEffect(() => {
    if (!loading && !checklistDefaultApplied) {
      setChecklistOpen(!setupComplete)
      setChecklistDefaultApplied(true)
    }
  }, [loading, setupComplete, checklistDefaultApplied])

  const metricCards = [
    ["Active year", summary.activeYear?.name ?? "None"],
    ["Grades", loading ? "-" : String(summary.gradeCount)],
    ["Sections", loading ? "-" : String(summary.sectionCount)],
    ["Subjects", loading ? "-" : String(summary.subjectCount)],
    ["Shifts", loading ? "-" : String(summary.shiftCount)],
  ]

  return (
    <div className="flex max-w-5xl flex-col gap-6">
      <div className="rounded-lg border bg-muted/30 p-4 text-sm">
        <p className="font-medium">
          {summary.profile ? summary.profile.name : "Your school"}
          {summary.profile?.schoolCode ? (
            <span className="text-muted-foreground ml-2 font-normal">({summary.profile.schoolCode})</span>
          ) : null}
        </p>
        <p className="text-muted-foreground mt-1">
          {setupComplete
            ? "Core school setup and academic structure are in place. Student, attendance, and fee figures will appear here when those modules are connected."
            : "Finish the setup checklist below so timetables, enrollment, and reports can use consistent defaults."}
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        {metricCards.map(([label, value]) => (
          <Card key={label}>
            <CardHeader className="pb-2">
              <CardTitle className="text-muted-foreground text-sm font-medium">{label}</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-xl font-semibold tabular-nums">{value}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <Collapsible
        open={checklistOpen}
        onOpenChange={setChecklistOpen}
        className="group/collapsible"
      >
        <Card>
          <CollapsibleTrigger className="w-full cursor-pointer text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/50 rounded-t-xl">
            <CardHeader className="flex flex-row items-start gap-3 space-y-0 pb-3">
              <div className="min-w-0 flex-1 space-y-1.5">
                <CardTitle className="text-base">Setup checklist</CardTitle>
                <CardDescription>
                  {loading
                    ? "Loading setup status…"
                    : setupComplete
                      ? "All recommended steps are done. Expand to review each step."
                      : `${completedStepCount} of ${checklist.length} recommended steps complete`}
                </CardDescription>
              </div>
              {setupComplete && !checklistOpen ? (
                <IconCircleCheck className="mt-0.5 size-5 shrink-0 text-green-600" aria-hidden />
              ) : null}
              <IconChevronDown
                className="text-muted-foreground mt-1 size-5 shrink-0 transition-transform duration-200 group-data-open/collapsible:rotate-180"
                aria-hidden
              />
            </CardHeader>
          </CollapsibleTrigger>
          <CollapsibleContent>
            <CardContent className="pt-0">
              <ul className="flex flex-col gap-3">
                {checklist.map((item) => {
                  const accessible = canRead(item.href)
                  const rowClass =
                    "flex items-start gap-3 rounded-lg border p-3 " +
                    (accessible ? "hover:bg-muted/50 transition-colors" : "opacity-70")
                  const body = (
                    <>
                      {item.done ? (
                        <IconCircleCheck className="mt-0.5 size-5 shrink-0 text-green-600" aria-hidden />
                      ) : (
                        <IconCircleDashed className="text-muted-foreground mt-0.5 size-5 shrink-0" aria-hidden />
                      )}
                      <span className="min-w-0 flex-1">
                        <span className="font-medium">{item.label}</span>
                        <span className="text-muted-foreground mt-0.5 block text-sm">
                          {item.hint}
                          {!accessible ? " · Ask a super admin for access to open this step" : null}
                        </span>
                      </span>
                    </>
                  )
                  return (
                    <li key={item.label}>
                      {accessible ? (
                        <Link href={item.href} className={rowClass}>
                          {body}
                        </Link>
                      ) : (
                        <div className={rowClass}>{body}</div>
                      )}
                    </li>
                  )
                })}
              </ul>
            </CardContent>
          </CollapsibleContent>
        </Card>
      </Collapsible>

      <Card className="border-dashed">
        <CardHeader>
          <CardTitle className="text-base">Operations overview</CardTitle>
          <CardDescription>
            Attendance, admissions, fees, and bus routes are not connected in this milestone. Daily totals and alerts will
            show on this dashboard once those modules are enabled.
          </CardDescription>
        </CardHeader>
      </Card>
    </div>
  )
}