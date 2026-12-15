"use client"

import Link from "next/link"
import { IconLayoutDashboard, IconLogout } from "@tabler/icons-react"

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { applicantInitial } from "@/lib/applicant-display"
import { clearApplicantToken } from "@/lib/applicant-session"
import { cn } from "@/lib/utils"

function ApplicantAvatar({ email, className }: { email: string; className?: string }) {
  return (
    <span
      className={cn(
        "bg-primary text-primary-foreground flex size-9 shrink-0 items-center justify-center rounded-full text-sm font-semibold",
        className,
      )}
    >
      {applicantInitial(email)}
    </span>
  )
}

type ApplicantNavUserMenuProps = {
  email: string
  /** Sidebar footer layout with email beside the avatar */
  variant?: "compact" | "sidebar"
}

export function ApplicantNavUserMenu({ email, variant = "compact" }: ApplicantNavUserMenuProps) {
  function signOut() {
    clearApplicantToken()
    window.location.href = "/?auth=login"
  }

  if (variant === "sidebar") {
    return (
      <DropdownMenu>
        <DropdownMenuTrigger
          className="hover:bg-muted/70 flex w-full items-center gap-2 rounded-lg px-2 py-2 text-left text-sm transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <ApplicantAvatar email={email} />
          <span className="min-w-0 flex-1">
            <span className="text-muted-foreground block text-xs">Signed in as</span>
            <span className="block truncate font-medium">{email}</span>
          </span>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-48">
          <DropdownMenuItem onClick={signOut}>
            <IconLogout className="size-4" />
            Sign out
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    )
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className="rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring"
        aria-label="Account menu"
      >
        <ApplicantAvatar email={email} />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <div className="px-2 py-1.5">
          <span className="text-muted-foreground text-xs">Signed in as</span>
          <span className="block truncate text-sm font-medium">{email}</span>
        </div>
        <DropdownMenuItem render={<Link href="/portal" />}>
          <IconLayoutDashboard className="size-4" />
          Dashboard
        </DropdownMenuItem>
        <DropdownMenuItem onClick={signOut}>
          <IconLogout className="size-4" />
          Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}