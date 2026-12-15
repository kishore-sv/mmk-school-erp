"use client"

import { IconArrowRight } from "@tabler/icons-react"

import { ApplicantPublicNavAuth } from "@/features/auth/applicant-public-nav-auth"

export function PublicNavActions({ admissionsOpen }: { admissionsOpen: boolean }) {
  return (
    <ApplicantPublicNavAuth
      admissionsOpen={admissionsOpen}
      className="shrink-0"
      signUpLabel={
        <>
          Start application
          <IconArrowRight className="size-4" />
        </>
      }
    />
  )
}