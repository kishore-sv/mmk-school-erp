import type { Metadata } from "next"
import { headers } from "next/headers"
import Link from "next/link"

import { generatePortalLoginMetadata } from "@/lib/seo/generate-login-metadata"

import { AppCrumbs } from "@/components/app-crumbs"
import { AuthBannerPanel } from "@/components/auth-banner-panel"
import { AuthBranding } from "@/components/auth-branding"
import { PortalLoginForm } from "@/components/portal-login-form"
import { activeSchoolFromHost } from "@/lib/tenant-context"

export async function generateMetadata(): Promise<Metadata> {
  return generatePortalLoginMetadata("teacherLogin", "/teacher/login", "Teacher login")
}

export default async function TeacherLoginPage() {
  const host = (await headers()).get("host") ?? ""
  const school = await activeSchoolFromHost(host)
  const name = school?.name ?? "your school"

  return (
    <div className="grid min-h-svh lg:grid-cols-2">
      <div className="flex flex-col gap-4 p-6 md:p-10">
        <AppCrumbs />
        <div className="flex justify-center gap-2 md:justify-start">
          <Link href="/" className="flex items-center gap-2 font-medium">
            {school?.logoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={school.logoUrl} alt="" className="size-8 rounded-md border object-contain" />
            ) : null}
            {name}
          </Link>
        </div>
        <div className="flex flex-1 items-center justify-center">
          <div className="flex w-full max-w-xs flex-col gap-6">
            <AuthBranding
              logoUrl={school?.logoUrl ?? null}
              welcome={`Teacher sign-in`}
              description={`Sign in to the teacher portal for ${name}. Use your school work email and portal password.`}
            />
            <PortalLoginForm
              role="teacher"
              usernameLabel="Work email"
              usernameType="email"
              forgotHref="/teacher/forgot-password"
            />
          </div>
        </div>
      </div>
      <AuthBannerPanel bannerUrl={school?.bannerUrl ?? null} schoolName={name} />
    </div>
  )
}