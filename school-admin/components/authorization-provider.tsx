"use client"

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react"
import { usePathname } from "next/navigation"

import { api } from "@/lib/api"
import { canReadPage, type ClientAuthorization } from "@/lib/authorization"

type SessionUser = {
  name: string
  email: string
  schoolName: string
  schoolLogoUrl: string | null
  showSuperAdminWelcome?: boolean
  authorization?: ClientAuthorization | null
}

type AuthorizationContextValue = {
  user: SessionUser | null
  authorization: ClientAuthorization | null
  ready: boolean
  reload: () => Promise<void>
  canRead: (href: string) => boolean
}

const AuthorizationContext = createContext<AuthorizationContextValue | null>(null)

export function AuthorizationProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const [user, setUser] = useState<SessionUser | null>(null)
  const [authorization, setAuthorization] = useState<ClientAuthorization | null>(null)
  const [ready, setReady] = useState(false)

  const reload = useCallback(async () => {
    const result = await api<{ user: SessionUser }>("/auth/me")
    setUser(result.user)
    setAuthorization(result.user.authorization ?? null)
    setReady(true)
  }, [])

  useEffect(() => {
    void reload().catch(() => {
      setUser(null)
      setAuthorization(null)
      setReady(true)
    })
  }, [reload, pathname])

  const value = useMemo<AuthorizationContextValue>(
    () => ({
      user,
      authorization,
      ready,
      reload,
      canRead: (href) => canReadPage(authorization, href),
    }),
    [authorization, ready, reload, user],
  )

  return <AuthorizationContext.Provider value={value}>{children}</AuthorizationContext.Provider>
}

export function useAuthorization() {
  const context = useContext(AuthorizationContext)
  if (!context) {
    throw new Error("useAuthorization must be used within AuthorizationProvider")
  }
  return context
}