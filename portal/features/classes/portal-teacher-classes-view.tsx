"use client"

import Link from "next/link"
import { useCallback, useEffect, useState } from "react"
import { IconBook, IconClipboardCheck, IconUsers } from "@tabler/icons-react"

import { PortalEmptyState } from "@/components/portal-empty-state"
import { usePortalSession } from "@/components/portal-session-provider"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { fetchTeacherClasses, type PortalTeacherClassesResponse } from "@/lib/classes/api"
import { notifyApiFailure } from "@/lib/notify"

export function PortalTeacherClassesView() {
  const { user, ready } = usePortalSession()
  const [data, setData] = useState<PortalTeacherClassesResponse | null>(null)
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const result = await fetchTeacherClasses()
      setData(result)
    } catch (caught) {
      notifyApiFailure(caught, "Your class assignments could not be loaded")
      setData(null)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (!ready || !user) {
      return
    }
    void load()
  }, [load, ready, user])

  if (!ready) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-48 w-full" />
      </div>
    )
  }

  const classes = data?.classes ?? []

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">My classes</h1>
        <p className="text-muted-foreground mt-1 text-sm">
          Sections and subjects assigned to you for the active academic year.
          {data?.academicYear.name ? ` · ${data.academicYear.name}` : ""}
        </p>
      </div>

      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          <Skeleton className="h-44 w-full" />
          <Skeleton className="h-44 w-full" />
          <Skeleton className="h-44 w-full" />
        </div>
      ) : classes.length === 0 ? (
        <PortalEmptyState
          title="No classes assigned yet"
          description="When your school admin links you to sections and subjects, they will appear here. You can still use timetable and communication from the sidebar."
          illustrationSrc="/illustrations/classes_empty.png"
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {classes.map((item) => (
            <Card key={item.sectionId} className="flex flex-col">
              <CardHeader className="pb-2">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <CardTitle className="text-base leading-snug">{item.label}</CardTitle>
                  {item.isClassTeacher ? (
                    <Badge variant="outline" className="shrink-0 border-primary/40 bg-primary/5 text-primary">
                      Class teacher
                    </Badge>
                  ) : null}
                </div>
                <CardDescription className="flex items-center gap-1.5">
                  <IconUsers className="size-3.5 shrink-0" />
                  {item.studentCount === 1 ? "1 student enrolled" : `${item.studentCount} students enrolled`}
                </CardDescription>
              </CardHeader>
              <CardContent className="flex flex-1 flex-col gap-4 pt-0">
                <div>
                  <p className="text-muted-foreground mb-2 text-xs font-medium uppercase tracking-wide">
                    Your subjects
                  </p>
                  {item.subjects.length === 0 ? (
                    <p className="text-muted-foreground text-sm">No subject assignments for this section.</p>
                  ) : (
                    <ul className="flex flex-wrap gap-1.5">
                      {item.subjects.map((subject) => (
                        <Badge key={subject.id} variant="secondary" className="font-normal">
                          {subject.label}
                        </Badge>
                      ))}
                    </ul>
                  )}
                </div>
                <div className="mt-auto flex flex-wrap gap-2">
                  {item.isClassTeacher ? (
                    <Button variant="outline" size="sm" nativeButton={false} render={<Link href="/teacher/attendance" />}>
                      <IconClipboardCheck className="size-4" />
                      Attendance
                    </Button>
                  ) : null}
                  <Button variant="outline" size="sm" nativeButton={false} render={<Link href="/teacher/homework" />}>
                    <IconBook className="size-4" />
                    Homework
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}