import { headers } from "next/headers"

import { AuthBranding } from "@/components/auth-branding"
import { LoginForm } from "@/features/auth/login-form"
import { activeSchoolFromHost } from "@/lib/tenant-context"

export default async function LoginPage() {
  const host = (await headers()).get("host") ?? ""
  const school = await activeSchoolFromHost(host)
  const name = school?.name ?? "your school"

  return (
    <main className="mx-auto flex min-h-svh w-full max-w-md flex-col justify-center gap-6 p-6">
      <AuthBranding
        logoUrl={school?.logoUrl ?? null}
        welcome={`Welcome to ${name} admin`}
        description="Use the administrator account for this school."
      />
      <LoginForm />
    </main>
  )
}