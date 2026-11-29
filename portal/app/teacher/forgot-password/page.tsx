import { headers } from "next/headers"
import Link from "next/link"

import { AuthBannerPanel } from "@/components/auth-banner-panel"
import { AuthBranding } from "@/components/auth-branding"
import { TeacherRecoveryForm } from "@/features/auth/teacher-recovery-form"
import { activeSchoolFromHost } from "@/lib/tenant-context"

export default async function TeacherForgotPasswordPage() {
  const host = (await headers()).get("host") ?? ""
  const school = await activeSchoolFromHost(host)
  const name = school?.name ?? "your school"

  return (
    <div className="grid min-h-svh lg:grid-cols-2">
      <div className="flex flex-col gap-4 p-6 md:p-10">
        <div className="flex justify-center gap-2 md:justify-start">
          <Link href="/teacher/login" className="text-sm text-muted-foreground hover:text-foreground">
            Back to teacher sign-in
          </Link>
        </div>
        <div className="flex flex-1 items-center justify-center">
          <div className="flex w-full max-w-xs flex-col gap-6">
            <AuthBranding
              logoUrl={school?.logoUrl ?? null}
              welcome="Reset teacher password"
              description={`We will email a verification code to your work email on file for ${name}.`}
            />
            <TeacherRecoveryForm mode="forgot" />
          </div>
        </div>
      </div>
      <AuthBannerPanel bannerUrl={school?.bannerUrl ?? null} schoolName={name} />
    </div>
  )
}