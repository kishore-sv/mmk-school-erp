"use client"

import { useEffect, useState, type ReactNode } from "react"

import { PortalEmptyState } from "@/components/portal-empty-state"
import { usePortalSession } from "@/components/portal-session-provider"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import type { PortalProfilePayload } from "@/features/portal-types"
import { portalApi } from "@/lib/api"
import { formatDisplayDate } from "@/lib/format-display-date"
import { notifyApiFailure } from "@/lib/notify"

function ProfileRow({ label, value }: { label: string; value: string | null | undefined }) {
  if (!value?.trim()) {
    return null
  }
  return (
    <div className="flex flex-col gap-0.5 border-b py-3 text-sm last:border-0 sm:flex-row sm:items-center sm:justify-between">
      <span className="text-muted-foreground">{label}</span>
      <span className="font-medium">{value}</span>
    </div>
  )
}

export function PortalProfileView({
  title,
  description,
}: {
  title: string
  description: string
}) {
  const { user } = usePortalSession()
  const [profile, setProfile] = useState<PortalProfilePayload | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    setLoading(true)
    portalApi<{ profile: PortalProfilePayload }>("/profile")
      .then((result) => setProfile(result.profile))
      .catch((caught) => {
        notifyApiFailure(caught, "Profile could not be loaded")
        setProfile(null)
      })
      .finally(() => setLoading(false))
  }, [user?.selectedStudent?.studentId])

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-64 w-full" />
      </div>
    )
  }

  if (!profile) {
    return <PortalEmptyState title="Profile unavailable" description="We could not load profile details for this account." />
  }

  if (profile.role === "teacher") {
    return (
      <ProfileLayout title={title} description={description} name={profile.displayName} photoUrl={profile.photoUrl} subtitle={profile.designation}>
        <ProfileRow label="Staff number" value={profile.staffNumber} />
        <ProfileRow label="Department" value={profile.departmentName} />
        <ProfileRow label="Work email" value={profile.workEmail} />
        <ProfileRow label="Work phone" value={profile.workPhone} />
        <ProfileRow label="Portal sign-in" value={profile.loginUsername} />
        <ProfileRow label="Qualification" value={profile.qualification} />
        <ProfileRow label="Specialization" value={profile.specialization} />
      </ProfileLayout>
    )
  }

  if (profile.role === "student") {
    return (
      <ProfileLayout title={title} description={description} name={profile.displayName} photoUrl={profile.photoUrl} subtitle={profile.academicYearName}>
        <ProfileRow label="Class" value={[profile.classLabel, profile.sectionLabel].filter(Boolean).join(" · ") || null} />
        <ProfileRow label="Roll number" value={profile.rollNumber} />
        <ProfileRow label="Student number" value={profile.studentNumber} />
        <ProfileRow label="Admission number" value={profile.admissionNumber} />
        <ProfileRow label="Date of birth" value={formatDisplayDate(profile.dateOfBirth)} />
        <ProfileRow label="Gender" value={profile.gender} />
        <ProfileRow label="Portal sign-in" value={profile.loginUsername} />
      </ProfileLayout>
    )
  }

  const child = profile.child
  return (
    <ProfileLayout
      title={title}
      description={description}
      name={child.displayName}
      photoUrl={child.photoUrl}
      subtitle={`${profile.parentDisplayName} · Parent account`}
    >
      <ProfileRow label="Class" value={[child.classLabel, child.sectionLabel].filter(Boolean).join(" · ") || null} />
      <ProfileRow label="Academic year" value={child.academicYearName} />
      <ProfileRow label="Roll number" value={child.rollNumber} />
      <ProfileRow label="Student number" value={child.studentNumber} />
      <ProfileRow label="Admission number" value={child.admissionNumber} />
      <ProfileRow label="Date of birth" value={formatDisplayDate(child.dateOfBirth)} />
      <ProfileRow label="Gender" value={child.gender} />
      <ProfileRow label="Parent sign-in" value={profile.loginUsername} />
    </ProfileLayout>
  )
}

function ProfileLayout({
  title,
  description,
  name,
  subtitle,
  photoUrl,
  children,
}: {
  title: string
  description: string
  name: string
  subtitle: string
  photoUrl: string | null
  children: ReactNode
}) {
  const initials = name
    .split(" ")
    .map((part) => part.charAt(0))
    .join("")
    .slice(0, 2)
    .toUpperCase()

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        <p className="text-muted-foreground mt-1 text-sm">{description}</p>
      </div>
      <Card>
        <CardHeader className="flex flex-row items-center gap-4">
          <Avatar className="size-16">
            {photoUrl ? <AvatarImage alt="" src={photoUrl} /> : null}
            <AvatarFallback>{initials}</AvatarFallback>
          </Avatar>
          <div>
            <CardTitle className="text-xl">{name}</CardTitle>
            <CardDescription>{subtitle}</CardDescription>
          </div>
        </CardHeader>
        <CardContent>{children}</CardContent>
      </Card>
    </div>
  )
}