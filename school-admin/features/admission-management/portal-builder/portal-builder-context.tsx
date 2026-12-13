"use client"

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react"
import { toast } from "sonner"

import {
  fetchPortalBuilderState,
  publishPortalBuilder,
  probeAdmissionPortalBuilderApi,
  savePortalBuilderDraft,
  type PortalBuilderState,
} from "@/lib/admissions/portal-builder-api"

type SaveState = "idle" | "saving" | "saved" | "error"

type PortalBuilderContextValue = {
  loading: boolean
  apiAvailable: boolean
  state: PortalBuilderState | null
  saveState: SaveState
  previewViewport: "desktop" | "tablet" | "mobile"
  setPreviewViewport: (value: "desktop" | "tablet" | "mobile") => void
  refresh: () => Promise<void>
  patchDraft: (body: Record<string, unknown>, options?: { silent?: boolean }) => Promise<void>
  publish: () => Promise<void>
}

const PortalBuilderContext = createContext<PortalBuilderContextValue | null>(null)

export function PortalBuilderProvider({ children }: { children: ReactNode }) {
  const [loading, setLoading] = useState(true)
  const [apiAvailable, setApiAvailable] = useState(false)
  const [state, setState] = useState<PortalBuilderState | null>(null)
  const [saveState, setSaveState] = useState<SaveState>("idle")
  const [previewViewport, setPreviewViewport] = useState<"desktop" | "tablet" | "mobile">("desktop")
  const saveQueue = useRef<Promise<void>>(Promise.resolve())

  const refresh = useCallback(async () => {
    setLoading(true)
    try {
      const availability = await probeAdmissionPortalBuilderApi()
      setApiAvailable(availability === "available")
      if (availability !== "available") {
        setState(null)
        return
      }
      setState(await fetchPortalBuilderState())
    } catch (error) {
      setApiAvailable(false)
      toast.error(error instanceof Error ? error.message : "Could not load portal builder.")
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void refresh()
  }, [refresh])

  const patchDraft = useCallback(async (body: Record<string, unknown>, options?: { silent?: boolean }) => {
    setSaveState("saving")
    const task = saveQueue.current.then(async () => {
      try {
        await savePortalBuilderDraft(body)
        await refresh()
        setSaveState("saved")
        if (!options?.silent) {
          toast.success("Draft saved.")
        }
      } catch (error) {
        setSaveState("error")
        toast.error(error instanceof Error ? error.message : "Draft save failed.")
        throw error
      }
    })
    saveQueue.current = task.catch(() => undefined)
    await task
  }, [refresh])

  const publish = useCallback(async () => {
    try {
      await publishPortalBuilder()
      toast.success("Published admissions website.")
      await refresh()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Publish failed.")
      throw error
    }
  }, [refresh])

  const value = useMemo(
    () => ({
      loading,
      apiAvailable,
      state,
      saveState,
      previewViewport,
      setPreviewViewport,
      refresh,
      patchDraft,
      publish,
    }),
    [apiAvailable, loading, patchDraft, previewViewport, publish, refresh, saveState, state],
  )

  return <PortalBuilderContext.Provider value={value}>{children}</PortalBuilderContext.Provider>
}

export function usePortalBuilder() {
  const ctx = useContext(PortalBuilderContext)
  if (!ctx) {
    throw new Error("usePortalBuilder must be used within PortalBuilderProvider")
  }
  return ctx
}