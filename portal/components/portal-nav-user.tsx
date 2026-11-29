"use client"

import { useRouter } from "next/navigation"

import { usePortalSession } from "@/components/portal-session-provider"
import { NavUser } from "@/components/nav-user"
import { api } from "@/lib/api"
import { loginForRole } from "@/lib/navigation"
import { parentAvatarGradientStyle } from "@/lib/parent-avatar-gradient"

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

  const isParent = user.role === "parent"
  const parentInitial = isParent
    ? (user.displayName.trim().charAt(0).toUpperCase() || "P")
    : undefined

  return (
    <NavUser
      user={{
        name: user.displayName,
        email: user.loginUsername,
        avatar: isParent ? "" : (user.profilePhotoUrl ?? ""),
      }}
      initialsOverride={parentInitial}
      fallbackStyle={isParent ? parentAvatarGradientStyle(user.entityId) : undefined}
      onLogout={() => void logout()}
    />
  )
}