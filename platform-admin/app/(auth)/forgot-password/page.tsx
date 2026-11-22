import { CrumbTrail } from "@/components/page-crumbs"
import { RecoveryForm } from "@/features/auth/recovery-form"

export default function ForgotPasswordPage() {
  return (
    <main className="bg-muted flex min-h-svh items-center justify-center p-6">
      <div className="bg-background w-full max-w-md rounded-xl border p-8">
        <CrumbTrail crumbs={[{ label: "Sign in", href: "/login" }, { label: "Forgot password" }]} />
        <img src="/logo/mmk-wordmark.svg" alt="MMK School ERP" className="mt-4 h-8" />
        <p className="text-muted-foreground mt-4 text-sm">Platform Admin</p>
        <div className="mt-4">
          <RecoveryForm />
        </div>
      </div>
    </main>
  )
}
