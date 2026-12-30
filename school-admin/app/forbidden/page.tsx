import Link from "next/link"

import { Button } from "@/components/ui/button"

export default function ForbiddenPage() {
  return (
    <div className="mx-auto flex min-h-[60vh] max-w-lg flex-col items-center justify-center gap-4 p-6 text-center">
      <img
        src="/illustrations/tv.svg"
        alt=""
        aria-hidden
        className="pointer-events-none h-36 w-auto max-w-[min(100%,20rem)] select-none sm:h-44"
      />
      <h1 className="text-2xl font-semibold">Access denied</h1>
      <p className="text-muted-foreground text-sm">
        You do not have permission to open this page. If you need access, ask your school super administrator to
        update your role.
      </p>
      <Button nativeButton={false} render={<Link href="/dashboard" />}>
        Back to dashboard
      </Button>
    </div>
  )
}