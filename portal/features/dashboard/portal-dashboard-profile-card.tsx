import Link from "next/link"
import type { ReactNode } from "react"

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import type { PortalDashboardProfileCard } from "@/features/portal-types"

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("")
}

function joinBullets(...parts: Array<string | null | undefined>) {
  return parts.map((part) => part?.trim()).filter(Boolean).join(" · ")
}

function classProgramLine(
  classLabel: string | null,
  sectionLabel: string | null,
  academicYearName: string | null | undefined,
) {
  const gradeSection = [classLabel, sectionLabel].filter(Boolean).join("-")
  return joinBullets(gradeSection || null, academicYearName)
}

function ProfileLine({ children }: { children: ReactNode }) {
  if (!children) {
    return null
  }
  return <p className="text-sm leading-relaxed text-white/90">{children}</p>
}

function ProfilePhoto({ name, photoUrl, size = "lg" }: { name: string; photoUrl: string | null; size?: "lg" | "md" }) {
  const dimension = size === "lg" ? "size-24 shrink-0 ring-4 ring-white/90" : "size-20 shrink-0 ring-4 ring-white/90"
  return (
    <Avatar className={dimension}>
      {photoUrl ? <AvatarImage alt="" src={photoUrl} /> : null}
      <AvatarFallback className="bg-white/20 text-lg text-white">{initials(name)}</AvatarFallback>
    </Avatar>
  )
}

export function PortalDashboardProfileCard({
  card,
  profileHref,
  heading = "My profile",
}: {
  card: PortalDashboardProfileCard
  profileHref: string
  heading?: string
}) {
  return (
    <Link
      href={profileHref}
      className="block rounded-2xl bg-gradient-to-br from-violet-600 via-indigo-600 to-sky-600 p-5 text-white shadow-md transition-opacity hover:opacity-[0.98]"
    >
      <p className="text-xs font-semibold tracking-[0.2em] text-white/75 uppercase">{heading}</p>

      {card.role === "student" ? (
        <div className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-start">
          <ProfilePhoto name={card.displayName} photoUrl={card.photoUrl} />
          <div className="min-w-0 flex-1 space-y-2">
            <h2 className="text-2xl font-semibold tracking-tight">{card.displayName}</h2>
            <ProfileLine>
              {joinBullets(
                card.rollNumber ? `Roll No. ${card.rollNumber}` : null,
                `Student No. ${card.studentNumber}`,
                card.admissionNumber && card.admissionNumber !== card.studentNumber
                  ? `Admission No. ${card.admissionNumber}`
                  : null,
              )}
            </ProfileLine>
            <ProfileLine>{classProgramLine(card.classLabel, card.sectionLabel, card.academicYearName)}</ProfileLine>
            <ProfileLine>Portal sign-in · {card.loginUsername}</ProfileLine>
            {card.guardians.map((guardian) => (
              <ProfileLine key={guardian.label}>
                {guardian.label} · {guardian.name}
              </ProfileLine>
            ))}
          </div>
        </div>
      ) : null}

      {card.role === "teacher" ? (
        <div className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-start">
          <ProfilePhoto name={card.displayName} photoUrl={card.photoUrl} />
          <div className="min-w-0 flex-1 space-y-2">
            <h2 className="text-2xl font-semibold tracking-tight">{card.displayName}</h2>
            <ProfileLine>{joinBullets(`Staff No. ${card.staffNumber}`, card.designation)}</ProfileLine>
            {card.departmentName ? <ProfileLine>{card.departmentName}</ProfileLine> : null}
            <ProfileLine>{joinBullets(card.workEmail, card.workPhone)}</ProfileLine>
          </div>
        </div>
      ) : null}

      {card.role === "parent" ? (
        <div className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-start">
          <ProfilePhoto name={card.child.displayName} photoUrl={card.child.photoUrl} />
          <div className="min-w-0 flex-1 space-y-2">
            <h2 className="text-2xl font-semibold tracking-tight">{card.child.displayName}</h2>
            <ProfileLine>
              {joinBullets(
                card.child.rollNumber ? `Roll No. ${card.child.rollNumber}` : null,
                `Student No. ${card.child.studentNumber}`,
              )}
            </ProfileLine>
            <ProfileLine>
              {classProgramLine(card.child.classLabel, card.child.sectionLabel, card.child.academicYearName)}
            </ProfileLine>
            <ProfileLine>Parent · {card.parentDisplayName}</ProfileLine>
          </div>
        </div>
      ) : null}
    </Link>
  )
}