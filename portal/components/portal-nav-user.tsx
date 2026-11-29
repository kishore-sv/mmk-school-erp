"use client"

import { useRouter } from "next/navigation"

import { usePortalSession } from "@/components/portal-session-provider"
import { NavUser } from "@/components/nav-user"
import { api } from "@/lib/api"
import { loginForRole } from "@/lib/navigation"

export function PortalNavUser() {
  const { user, ready } = usePortalSession()
  const router = useRouter()

  if (!ready) {
    return (
      <NavUser
        user={{
          name: "Loading…",
          email: "",
          avatar: "",
        }}
      />
    )
  }

  if (!user) {
    return (
      <NavUser
        user={{
          name: "Not signed in",
          email: "",
          avatar: "",
        }}
      />
    )
  }

  async function logout() {
    await api("/logout", { method: "POST" }).catch(() => undefined)
    router.push(loginForRole(user!.role))
    router.refresh()
  }

  return (
    <NavUser
      user={{
        name: user.displayName,
        email: user.loginUsername,
        avatar: user.profilePhotoUrl ?? "",
      }}
      onLogout={() => void logout()}
    />
  )
}