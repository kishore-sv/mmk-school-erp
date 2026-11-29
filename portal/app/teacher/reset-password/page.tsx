import { headers } from "next/headers"
import Link from "next/link"

import { AuthBannerPanel } from "@/components/auth-banner-panel"
import { AuthBranding } from "@/components/auth-branding"
import { TeacherRecoveryForm } from "@/features/auth/teacher-recovery-form"
import { activeSchoolFromHost } from "@/lib/tenant-context"

export default async function TeacherResetPasswordPage() {
  const host = (await headers()).get("host") ?? ""
  const school = await activeSchoolFromHost(host)
  const name = school?.name ?? "your school"

  return (
    <div className="grid min-h-svh lg:grid-cols-2">
      <div className="flex flex-col gap-4 p-6 md:p-10">
        <Link href="/teacher/forgot-password" className="text-sm text-muted-foreground hover:text-foreground">
          Request a new code
        </Link>
        <div className="flex flex-1 items-center justify-center">
          <div className="flex w-full max-w-xs flex-col gap-6">
            <AuthBranding
              logoUrl={school?.logoUrl ?? null}
              welcome="Choose a new password"
              description="Complete your teacher portal password reset."
            />
            <TeacherRecoveryForm mode="reset" />
          </div>
        </div>
      </div>
      <AuthBannerPanel bannerUrl={school?.bannerUrl ?? null} schoolName={name} />
    </div>
  )
}