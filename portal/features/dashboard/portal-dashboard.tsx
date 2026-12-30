"use client"

import Link from "next/link"
import { useEffect, useMemo, useState, type ReactNode } from "react"

import { PortalEmptyState } from "@/components/portal-empty-state"
import { PortalPageSkeleton } from "@/components/portal-page-skeleton"
import { usePortalSession } from "@/components/portal-session-provider"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import type { PortalDashboardPayload } from "@/features/portal-types"
import { PortalDashboardProfileCard } from "@/features/dashboard/portal-dashboard-profile-card"
import { usePortalFeatureEntitlements } from "@/lib/feature-entitlements"
import { portalApi } from "@/lib/api"
import { formatDisplayDate, formatDisplayDateLong } from "@/lib/format-display-date"
import { notifyApiFailure } from "@/lib/notify"
import { IconBook, IconCalendar, IconChairDirector, IconCheck, IconCheckbox, IconMessageCircle, IconUser } from "@tabler/icons-react"

type Role = "teacher" | "student" | "parent"

const PROFILE_HREF: Record<Role, string> = {
  teacher: "/teacher/profile",
  student: "/student/profile",
  parent: "/parent/profile",
}

const QUICK_LINKS: Record<Role, Array<{ title: string; href: string; description: string; icon: ReactNode }>> = {
  teacher: [
    { title: "School calendar", href: "/teacher/calendar", description: "Holidays and school events.",icon: <IconCalendar /> },
    { title: "My timetable", href: "/teacher/timetable", description: "This week's teaching schedule." ,icon: <IconCalendar />},
    { title: "My profile", href: "/teacher/profile", description: "Your staff profile details." ,icon: <IconUser />},
    {title:"Chats", href: "/teacher/communication", description: "Chat with your students." ,icon: <IconMessageCircle />},
    {title:"Diary & Homework", href: "/teacher/homework", description: "View your students' diary and homework." ,icon: <IconBook />},
    {title:"Attendance", href: "/teacher/attendance", description: "View your attendance." ,icon: <IconUser />},
  ],
  student: [
    { title: "School calendar", href: "/student/calendar", description: "Holidays and published events.", icon: <IconCalendar /> },
    { title: "Timetable", href: "/student/timetable", description: "Your class periods for the week." ,icon: <IconCalendar />},
    { title: "Profile", href: "/student/profile", description: "Your student record summary." ,icon: <IconUser />},
    {title:"Diary & Homework", href: "/student/diary-homework", description: "View your diary and homework." ,icon: <IconBook />},
    {title:"Attendance", href: "/student/attendance", description: "View your attendance." ,icon: <IconUser />},
  ],
  parent: [
    { title: "School calendar", href: "/parent/calendar", description: "Holidays and school events.", icon: <IconCalendar /> },
    { title: "Timetable", href: "/parent/timetable", description: "Schedule for the selected child." ,icon: <IconCalendar />},
    { title: "Child profile", href: "/parent/profile", description: "Class and enrollment details." ,icon: <IconUser />},
    { title: "Chats", href: "/parent/communication", description: "Chat with your child's teachers.", icon: <IconMessageCircle /> },
    {title:"Diary & Homework", href: "/parent/diary-homework", description: "View your child's diary and homework." ,icon: <IconBook />},
    {title:"Attendance", href: "/parent/attendance", description: "View your child's attendance." ,icon: <IconCheckbox />},

  ],
}

export function PortalDashboard({ role }: { role: Role }) {
  const { user, ready } = usePortalSession()
  const { isRouteEnabled } = usePortalFeatureEntitlements()
  const quickLinks = useMemo(
    () => QUICK_LINKS[role].filter((link) => isRouteEnabled(role, link.href)),
    [isRouteEnabled, role],
  )
  const [data, setData] = useState<PortalDashboardPayload | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!ready || !user) {
      return
    }
    setLoading(true)
    portalApi<{ dashboard: PortalDashboardPayload }>("/dashboard")
      .then((result) => setData(result.dashboard))
      .catch((caught) => notifyApiFailure(caught, "Dashboard could not be loaded"))
      .finally(() => setLoading(false))
  }, [ready, user, user?.selectedStudent?.studentId])

  if (!ready || loading) {
    return <PortalPageSkeleton />
  }

  if (!user || !data) {
    return <PortalEmptyState title="Dashboard unavailable" description="Sign in again to load your overview." />
  }

  const profileHeading = role === "parent" ? "My child" : "My profile"

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Dashboard</h1>
        <p className="text-muted-foreground mt-1 text-sm">{user.schoolName}</p>
      </div>

      <PortalDashboardProfileCard
        card={data.profileCard}
        profileHref={PROFILE_HREF[role]}
        heading={profileHeading}
      />

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Today · {formatDisplayDateLong(data.today)}</CardTitle>
          <CardDescription>{data.weekRange ? `Week ${formatDisplayDate(data.weekRange.split(" – ")[0] ?? "")} onward` : null}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          {data.todayHoliday ? (
            <Badge variant="secondary">Holiday · {data.todayHoliday.title}</Badge>
          ) : (
            <Badge variant="outline">{data.todayClassCount} class period{data.todayClassCount === 1 ? "" : "s"}</Badge>
          )}
          {data.todayEvents.map((event) => (
            <Badge key={event.id} variant="secondary">
              Event · {event.title}
            </Badge>
          ))}
        </CardContent>
      </Card>

      <DashboardSection title="Quick links">
        <DashboardGrid>
          {quickLinks.map((link) => (
            <Link key={link.href} href={link.href} className="rounded-lg border p-4 transition-colors hover:bg-accent/40">
              <div className="flex items-center gap-2 ">
                <div className="p-1 rounded-md flex items-center justify-center">
                {link.icon}
                </div>
                <p className="font-medium">{link.title}</p>
              </div>
              <p className="text-muted-foreground mt-1 text-sm">{link.description}</p>
            </Link>
          ))}
        </DashboardGrid>
      </DashboardSection>

      <DashboardSection title="Upcoming on the school calendar">
        {data.upcomingCalendar.length === 0 ? (
          <p className="text-muted-foreground text-sm">No upcoming holidays or events this month.</p>
        ) : (
          <ul className="divide-y rounded-lg border">
            {data.upcomingCalendar.map((entry) => (
              <li key={entry.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm">
                <div>
                  <p className="font-medium">{entry.title}</p>
                  {entry.description ? <p className="text-muted-foreground text-xs">{entry.description}</p> : null}
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant={entry.kind === "holiday" ? "secondary" : "outline"}>
                    {entry.kind === "holiday" ? "Holiday" : "Event"}
                  </Badge>
                  <span className="text-muted-foreground text-xs">
                    {formatDisplayDate(entry.startDate)}
                    {entry.endDate !== entry.startDate ? ` – ${formatDisplayDate(entry.endDate)}` : ""}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </DashboardSection>
    </div>
  )
}

function DashboardSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-3">
      <h2 className="text-sm font-medium">{title}</h2>
      {children}
    </section>
  )
}

function DashboardGrid({ children }: { children: ReactNode }) {
  return <div className="grid gap-3 md:grid-cols-3">{children}</div>
}