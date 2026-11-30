import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react"
import { router } from "expo-router"

import type { MobileSession, PortalRole, PortalUser } from "../types/portal"
import {
  fetchMe,
  loginPortal,
  logoutPortal,
  refreshPortal,
  selectChild as selectChildApi,
} from "../services/auth/auth-api"
import { clearSession, loadStoredSession, saveSession } from "../services/auth/session-store"
import { connectMobileRealtime, disconnectMobileRealtime } from "../services/realtime/socket-client"

type AuthState = {
  ready: boolean
  user: PortalUser | null
  session: MobileSession | null
  login: (input: { schoolCode: string; role: PortalRole; username: string; password: string }) => Promise<void>
  logout: () => Promise<void>
  restore: () => Promise<void>
  selectChild: (studentId: string) => Promise<void>
  getAccessToken: () => string | null
}

const AuthContext = createContext<AuthState | null>(null)

function homeRouteForRole(role: PortalRole): string {
  if (role === "teacher") return "/(teacher)"
  if (role === "student") return "/(student)"
  return "/(parent)"
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false)
  const [user, setUser] = useState<PortalUser | null>(null)
  const [session, setSession] = useState<MobileSession | null>(null)

  const applyAuth = useCallback(async (nextUser: PortalUser, nextSession: MobileSession) => {
    setUser(nextUser)
    setSession(nextSession)
    await saveSession(nextSession, nextUser)
  }, [])

  const restore = useCallback(async () => {
    const stored = await loadStoredSession()
    if (!stored) {
      setUser(null)
      setSession(null)
      setReady(true)
      return
    }
    try {
      let active = stored
      const absolute = Date.parse(stored.session.absoluteExpiresAt)
      if (Number.isFinite(absolute) && absolute <= Date.now()) {
        await clearSession()
        setUser(null)
        setSession(null)
        setReady(true)
        return
      }
      try {
        const me = await fetchMe(stored.user.schoolCode, stored.session.accessToken)
        active = { session: stored.session, user: me }
      } catch {
        const refreshed = await refreshPortal(stored.user.schoolCode, stored.session.refreshToken)
        active = refreshed
      }
      await applyAuth(active.user, active.session)
    } catch {
      await clearSession()
      setUser(null)
      setSession(null)
    } finally {
      setReady(true)
    }
  }, [applyAuth])

  useEffect(() => {
    void restore()
  }, [restore])

  useEffect(() => {
    if (!user || !session) {
      disconnectMobileRealtime()
      return
    }
    connectMobileRealtime({ accessToken: session.accessToken, schoolCode: user.schoolCode })
    return () => disconnectMobileRealtime()
  }, [session?.accessToken, user?.schoolCode])

  const login = useCallback(
    async (input: { schoolCode: string; role: PortalRole; username: string; password: string }) => {
      const result = await loginPortal(input)
      if (result.user.role !== input.role) {
        throw new Error("The username or password is incorrect.")
      }
      await applyAuth(result.user, result.session)
      router.replace(homeRouteForRole(result.user.role))
    },
    [applyAuth],
  )

  const logout = useCallback(async () => {
    const schoolCode = user?.schoolCode
    const refreshToken = session?.refreshToken
    setUser(null)
    setSession(null)
    await clearSession()
    if (schoolCode && refreshToken) {
      try {
        await logoutPortal(schoolCode, refreshToken)
      } catch {
        /* session may already be revoked */
      }
    }
    router.replace("/(auth)/login")
  }, [session?.refreshToken, user?.schoolCode])

  const selectChild = useCallback(
    async (studentId: string) => {
      if (!user || !session) {
        return
      }
      const result = await selectChildApi(user.schoolCode, session.accessToken, studentId)
      await applyAuth(result.user, result.session)
    },
    [applyAuth, session, user],
  )

  const value = useMemo<AuthState>(
    () => ({
      ready,
      user,
      session,
      login,
      logout,
      restore,
      selectChild,
      getAccessToken: () => session?.accessToken ?? null,
    }),
    [login, logout, ready, restore, selectChild, session, user],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthState {
  const value = useContext(AuthContext)
  if (!value) {
    throw new Error("useAuth must be used within AuthProvider")
  }
  return value
}