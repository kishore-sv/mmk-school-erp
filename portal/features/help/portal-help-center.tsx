"use client"

import Image from "next/image"

import { Card, CardContent } from "@/components/ui/card"
import { cn } from "cn"

const ROLE_EMPTY_COPY: Record<
  "teacher" | "student" | "parent",
  { title: string; description: string }
> = {
  teacher: {
    title: "Teacher help centre coming soon",
    description:
      "Guides for attendance, diary, marks, communication, and the rest of the teacher portal will appear here-only for staff accounts like yours.",
  },
  student: {
    title: "Student help centre coming soon",
    description:
      "Walkthroughs for timetable, homework, exams, and other student portal features will appear here-tailored to students, not parents or staff.",
  },
  parent: {
    title: "Parent help centre coming soon",
    description:
      "Guides for fees, leave, child profiles, and parent portal features will appear here-only for guardian accounts like yours.",
  },
}

function HelpEmptyIllustration({ title, description }: { title: string; description: string }) {
  return (
    <div className={cn("flex flex-col items-center justify-center gap-3 px-6 py-14 text-center")}>
      <Image
        src="/illustrations/list_empty_dark.svg"
        alt=""
        width={140}
        height={96}
        className="h-auto max-w-[140px] object-contain opacity-90"
      />
      <p className="text-base font-medium">{title}</p>
      <p className="text-muted-foreground max-w-md text-sm">{description}</p>
    </div>
  )
}

export function PortalHelpCenter({ role }: { role: "teacher" | "student" | "parent" }) {
  const copy = ROLE_EMPTY_COPY[role]
  return (
    <Card>
      <CardContent className="p-0">
        <HelpEmptyIllustration title={copy.title} description={copy.description} />
      </CardContent>
    </Card>
  )
}

export function PortalHelpView({
  role,
  title,
  description,
}: {
  role: "teacher" | "student" | "parent"
  title: string
  description: string
}) {
  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        <p className="text-muted-foreground mt-1 text-sm">{description}</p>
      </div>
      <PortalHelpCenter role={role} />
    </div>
  )
}