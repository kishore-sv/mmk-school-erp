import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react"
import { AppState } from "react-native"
import { router } from "expo-router"

import type { MobileSession, PortalRole, PortalUser } from "../types/portal"
import {
  fetchMe,
  loginPortal,
  logoutPortal,
  refreshPortal,
  selectChild as selectChildApi,
} from "../services/auth/auth-api"
import { registerMobileAuthBridge } from "../services/auth/auth-bridge"
import { clearSession, loadStoredSession, saveSession } from "../services/auth/session-store"
import { accessTokenNeedsRefresh } from "../services/auth/token-utils"
import { refreshMobileSession } from "../services/api/client"
import { isAuthError, isTransientError, type ApiFailure } from "../services/api/api-error"
import { getStableDeviceId } from "../services/realtime/device-id"
import { notifyAnnouncementRealtimeListeners } from "../services/realtime/announcement-realtime"
import { notifyNotificationRealtimeListeners } from "../services/realtime/notification-realtime"
import {
  connectMobileRealtime,
  disconnectMobileRealtime,
  resumeMobileRealtimeFromBackground,
  suspendMobileRealtimeForBackground,
  updateMobileRealtimeAuth,
} from "../services/realtime/socket-client"
import {
  deactivatePushTokenOnServer,
  getCachedNativePushToken,
  rememberNativePushToken,
} from "../services/notifications/push-token"
import { notificationService } from "../services/notifications/notification-service"
import { setupNotificationDeepLinks } from "../services/notifications/notification-deep-link"
import { homeRouteForRole, REQUIRED_PASSWORD_CHANGE_ROUTE } from "../lib/portal-navigation"
import { clearCachedSchoolFeatures } from "../lib/school-features"
import { fetchSchoolFeatures } from "../services/features/school-features-api"

export type AuthStatus = "initializing" | "authenticated" | "unauthenticated" | "refreshing"

type AuthState = {
  ready: boolean
  status: AuthStatus
  user: PortalUser | null
  session: MobileSession | null
  login: (input: { schoolCode: string; role: PortalRole; username: string; password: string }) => Promise<void>
  logout: () => Promise<void>
  restore: () => Promise<void>
  selectChild: (studentId: string) => Promise<void>
  replaceSession: (user: PortalUser, session: MobileSession) => Promise<void>
  getAccessToken: () => string | null
}

const AuthContext = createContext<AuthState | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false)
  const [status, setStatus] = useState<AuthStatus>("initializing")
  const [user, setUser] = useState<PortalUser | null>(null)
  const [session, setSession] = useState<MobileSession | null>(null)
  const sessionRef = useRef<MobileSession | null>(null)
  const userRef = useRef<PortalUser | null>(null)
  const deviceIdRef = useRef<string | null>(null)
  const expiringRef = useRef(false)

  useEffect(() => {
    sessionRef.current = session
    userRef.current = user
  }, [session, user])

  const applyAuth = useCallback(async (nextUser: PortalUser, nextSession: MobileSession) => {
    setUser(nextUser)
    setSession(nextSession)
    sessionRef.current = nextSession
    userRef.current = nextUser
    await saveSession(nextSession, nextUser)
    setStatus("authenticated")
    void fetchSchoolFeatures().catch(() => undefined)
  }, [])

  const expireAuth = useCallback(async () => {
    if (expiringRef.current) {
      return
    }
    expiringRef.current = true
    setUser(null)
    setSession(null)
    sessionRef.current = null
    userRef.current = null
    await clearSession()
    clearCachedSchoolFeatures()
    setStatus("unauthenticated")
    disconnectMobileRealtime()
    router.replace("/(auth)/login")
    expiringRef.current = false
  }, [])

  useEffect(() => {
    registerMobileAuthBridge({
      getCredentials: () => {
        const active = sessionRef.current
        const activeUser = userRef.current
        if (!active || !activeUser) {
          return null
        }
        return {
          schoolCode: activeUser.schoolCode,
          accessToken: active.accessToken,
          refreshToken: active.refreshToken,
        }
      },
      onSessionRefreshed: async ({ user: nextUser, session: nextSession }) => {
        await applyAuth(nextUser, nextSession)
        if (deviceIdRef.current) {
          updateMobileRealtimeAuth(nextSession.accessToken, nextUser.schoolCode, deviceIdRef.current)
        }
      },
      onSessionExpired: expireAuth,
    })
    return () => registerMobileAuthBridge(null)
  }, [applyAuth, expireAuth])

  const restore = useCallback(async () => {
    setStatus("initializing")
    const stored = await loadStoredSession()
    if (!stored) {
      setUser(null)
      setSession(null)
      setStatus("unauthenticated")
      setReady(true)
      return
    }
    const absolute = Date.parse(stored.session.absoluteExpiresAt)
    if (Number.isFinite(absolute) && absolute <= Date.now()) {
      await clearSession()
      setUser(null)
      setSession(null)
      setStatus("unauthenticated")
      setReady(true)
      return
    }

    try {
      const me = await fetchMe(stored.user.schoolCode, stored.session.accessToken)
      await applyAuth(me, stored.session)
    } catch (error) {
      const failure = error as ApiFailure
      if (isAuthError(failure)) {
        try {
          setStatus("refreshing")
          const refreshed = await refreshPortal(stored.user.schoolCode, stored.session.refreshToken)
          await applyAuth(refreshed.user, refreshed.session)
        } catch (refreshError) {
          const refreshFailure = refreshError as ApiFailure
          if (isAuthError(refreshFailure)) {
            await clearSession()
            setUser(null)
            setSession(null)
            setStatus("unauthenticated")
          } else if (isTransientError(refreshFailure)) {
            setUser(stored.user)
            setSession(stored.session)
            sessionRef.current = stored.session
            userRef.current = stored.user
            setStatus("authenticated")
          } else {
            await clearSession()
            setUser(null)
            setSession(null)
            setStatus("unauthenticated")
          }
        }
      } else if (isTransientError(failure)) {
        setUser(stored.user)
        setSession(stored.session)
        sessionRef.current = stored.session
        userRef.current = stored.user
        setStatus("authenticated")
      } else {
        await clearSession()
        setUser(null)
        setSession(null)
        setStatus("unauthenticated")
      }
    } finally {
      setReady(true)
    }
  }, [applyAuth])

  useEffect(() => {
    void restore()
  }, [restore])

  const registerPushIfPossible = useCallback(async () => {
    const activeUser = userRef.current
    const activeSession = sessionRef.current
    if (!activeUser || !activeSession) {
      return
    }
    try {
      await notificationService.registerPushToken(activeUser.schoolCode, activeSession.accessToken)
    } catch {
      /* retry on next foreground */
    }
  }, [])

  useEffect(() => {
    if (!user || !session) {
      disconnectMobileRealtime()
      return
    }
    let cancelled = false
    void (async () => {
      const deviceId = await getStableDeviceId()
      if (cancelled) {
        return
      }
      deviceIdRef.current = deviceId
      connectMobileRealtime({
        accessToken: session.accessToken,
        schoolCode: user.schoolCode,
        deviceId,
      })
      if (!cancelled) {
        await registerPushIfPossible()
      }
    })()
    return () => {
      cancelled = true
    }
  }, [user?.schoolCode, user?.accountId, session?.accessToken, registerPushIfPossible])

  const lastRealtimeTokenRef = useRef<string | null>(null)
  useEffect(() => {
    if (!user || !session || !deviceIdRef.current) {
      return
    }
    const previous = lastRealtimeTokenRef.current
    lastRealtimeTokenRef.current = session.accessToken
    if (previous && previous !== session.accessToken) {
      updateMobileRealtimeAuth(session.accessToken, user.schoolCode, deviceIdRef.current)
    }
  }, [session?.accessToken, user?.schoolCode, user])

  useEffect(() => {
    if (status !== "authenticated" || !user) {
      return
    }
    if (user.role !== "parent" && user.role !== "teacher" && user.role !== "student") {
      return
    }
    return setupNotificationDeepLinks(() => userRef.current?.role ?? null)
  }, [status, user?.role])

  useEffect(() => {
    const subscription = AppState.addEventListener("change", (nextState) => {
      const active = sessionRef.current
      const activeUser = userRef.current

      if (nextState === "background") {
        if (active && activeUser) {
          suspendMobileRealtimeForBackground()
        }
        return
      }

      if (nextState !== "active") {
        return
      }

      if (!active || !activeUser) {
        return
      }
      resumeMobileRealtimeFromBackground()
      void fetchSchoolFeatures().catch(() => undefined)
      if (accessTokenNeedsRefresh(active.accessToken)) {
        void refreshMobileSession()
      }
      notifyNotificationRealtimeListeners("notification:reconcile")
      notifyAnnouncementRealtimeListeners("announcement:reconcile")
      void registerPushIfPossible()
    })
    return () => subscription.remove()
  }, [registerPushIfPossible])

  const login = useCallback(
    async (input: { schoolCode: string; role: PortalRole; username: string; password: string }) => {
      const result = await loginPortal(input)
      if (result.user.role !== input.role) {
        throw new Error("The username or password is incorrect.")
      }
      await applyAuth(result.user, result.session)
      if (result.user.mustChangePassword) {
        router.replace(REQUIRED_PASSWORD_CHANGE_ROUTE)
      } else {
        router.replace(homeRouteForRole(result.user.role))
      }
    },
    [applyAuth],
  )

  const logout = useCallback(async () => {
    const schoolCode = user?.schoolCode
    const refreshToken = session?.refreshToken
    const accessToken = session?.accessToken
    const pushToken = getCachedNativePushToken()

    setUser(null)
    setSession(null)
    sessionRef.current = null
    userRef.current = null
    setStatus("unauthenticated")
    rememberNativePushToken(null)
    await clearSession()
    clearCachedSchoolFeatures()
    disconnectMobileRealtime()
    router.replace("/(auth)/login")

    if (schoolCode && accessToken && pushToken) {
      try {
        await deactivatePushTokenOnServer(schoolCode, accessToken, pushToken)
      } catch {
        /* best effort */
      }
    }
    if (schoolCode && refreshToken) {
      try {
        await logoutPortal(schoolCode, refreshToken)
      } catch {
        /* session may already be revoked */
      }
    }
  }, [session?.accessToken, session?.refreshToken, user?.schoolCode])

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
      status,
      user,
      session,
      login,
      logout,
      restore,
      selectChild,
      replaceSession: applyAuth,
      getAccessToken: () => session?.accessToken ?? null,
    }),
    [applyAuth, login, logout, ready, restore, selectChild, session, status, user],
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