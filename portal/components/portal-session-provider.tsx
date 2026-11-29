"use client"

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react"

import { api } from "@/lib/api"

export type LinkedChild = {
  studentId: string
  displayName: string
  classLabel: string | null
  sectionLabel: string | null
  isPrimary: boolean
  photoUrl: string | null
}

export type PortalUser = {
  role: "teacher" | "student" | "parent"
  accountId: string
  entityId: string
  loginUsername: string
  displayName: string
  subtitle: string
  mustChangePassword: boolean
  schoolId: string
  schoolCode: string
  schoolName: string
  schoolLogoUrl: string | null
  profilePhotoUrl: string | null
  selectedStudent?: LinkedChild | null
  linkedChildren?: LinkedChild[]
}

type PortalSessionContextValue = {
  user: PortalUser | null
  ready: boolean
  reload: () => Promise<void>
  selectChild: (studentId: string) => Promise<void>
}

const PortalSessionContext = createContext<PortalSessionContextValue | null>(null)

export function PortalSessionProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<PortalUser | null>(null)
  const [ready, setReady] = useState(false)

  const reload = useCallback(async () => {
    try {
      const result = await api<{ user: PortalUser }>("/me")
      setUser(result.user)
    } catch {
      setUser(null)
    } finally {
      setReady(true)
    }
  }, [])

  useEffect(() => {
    void reload()
  }, [reload])

  const selectChild = useCallback(async (studentId: string) => {
    const result = await api<{ user: PortalUser }>("/select-child", {
      method: "POST",
      body: JSON.stringify({ studentId }),
    })
    setUser(result.user)
  }, [])

  const value = useMemo(
    () => ({
      user,
      ready,
      reload,
      selectChild,
    }),
    [user, ready, reload, selectChild],
  )

  return <PortalSessionContext.Provider value={value}>{children}</PortalSessionContext.Provider>
}

export function usePortalSession() {
  const context = useContext(PortalSessionContext)
  if (!context) {
    throw new Error("usePortalSession must be used within PortalSessionProvider")
  }
  return context
}