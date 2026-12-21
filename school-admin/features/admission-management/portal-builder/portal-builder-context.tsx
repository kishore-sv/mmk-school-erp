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
  hasUnsavedChanges: boolean
  previewViewport: "desktop" | "tablet" | "mobile"
  setPreviewViewport: (value: "desktop" | "tablet" | "mobile") => void
  refresh: () => Promise<void>
  patchDraft: (body: Record<string, unknown>, options?: { silent?: boolean }) => void
  /** Apply a draft patch and persist it to the server (live site still needs publish). */
  persistDraft: (body: Record<string, unknown>) => Promise<void>
  saveAndPublish: () => Promise<void>
  canSaveAndPublish: boolean
}

const PortalBuilderContext = createContext<PortalBuilderContextValue | null>(null)

function draftSnapshotKey(draft: PortalBuilderState["draft"]): string {
  return JSON.stringify(draft)
}

function applyDraftPatch(draft: PortalBuilderState["draft"], body: Record<string, unknown>): PortalBuilderState["draft"] {
  const next: PortalBuilderState["draft"] = {
    website: { ...draft.website },
    formConfig: { ...draft.formConfig },
    settings: { ...draft.settings },
  }
  if (body.website !== undefined) {
    next.website = body.website as Record<string, unknown>
  }
  if (body.formConfig !== undefined) {
    next.formConfig = body.formConfig as Record<string, unknown>
  }
  if (body.settings !== undefined) {
    next.settings = body.settings as Record<string, unknown>
  }
  if (typeof body.templateId === "string") {
    next.website = { ...next.website, templateId: body.templateId }
  }
  return next
}

export function PortalBuilderProvider({ children }: { children: ReactNode }) {
  const [loading, setLoading] = useState(true)
  const [apiAvailable, setApiAvailable] = useState(false)
  const [state, setState] = useState<PortalBuilderState | null>(null)
  const [savedDraftKey, setSavedDraftKey] = useState("")
  const [saveState, setSaveState] = useState<SaveState>("idle")
  const [previewViewport, setPreviewViewport] = useState<"desktop" | "tablet" | "mobile">("desktop")
  const saveQueue = useRef<Promise<void>>(Promise.resolve())

  const syncSavedDraft = useCallback((next: PortalBuilderState) => {
    setSavedDraftKey(draftSnapshotKey(next.draft))
  }, [])

  const refresh = useCallback(async (options?: { silent?: boolean }) => {
    if (!options?.silent) {
      setLoading(true)
    }
    try {
      const availability = await probeAdmissionPortalBuilderApi()
      setApiAvailable(availability === "available")
      if (availability !== "available") {
        setState(null)
        setSavedDraftKey("")
        return
      }
      const next = await fetchPortalBuilderState()
      setState(next)
      syncSavedDraft(next)
      setSaveState("idle")
    } catch (error) {
      setApiAvailable(false)
      toast.error(error instanceof Error ? error.message : "Could not load portal builder.")
    } finally {
      if (!options?.silent) {
        setLoading(false)
      }
    }
  }, [syncSavedDraft])

  useEffect(() => {
    void refresh()
  }, [refresh])

  const hasUnsavedChanges = useMemo(() => {
    if (!state) {
      return false
    }
    return draftSnapshotKey(state.draft) !== savedDraftKey
  }, [savedDraftKey, state])

  const canSaveAndPublish = useMemo(() => {
    if (!state) {
      return false
    }
    return hasUnsavedChanges || state.publication.hasUnpublishedChanges
  }, [hasUnsavedChanges, state])

  const patchDraft = useCallback((body: Record<string, unknown>, _options?: { silent?: boolean }) => {
    setState((prev) => {
      if (!prev) {
        return prev
      }
      return { ...prev, draft: applyDraftPatch(prev.draft, body) }
    })
    setSaveState((current) => (current === "saving" ? current : "idle"))
  }, [])

  const persistDraft = useCallback(
    async (body: Record<string, unknown>) => {
      let snapshot: PortalBuilderState | null = null
      setState((prev) => {
        if (!prev) {
          return prev
        }
        snapshot = { ...prev, draft: applyDraftPatch(prev.draft, body) }
        return snapshot
      })
      if (!snapshot) {
        return
      }
      setSaveState("saving")
      try {
        await savePortalBuilderDraft({
          website: snapshot.draft.website,
          formConfig: snapshot.draft.formConfig,
          settings: snapshot.draft.settings,
        })
        syncSavedDraft(snapshot)
        setState((prev) =>
          prev
            ? {
                ...prev,
                publication: { ...prev.publication, hasUnpublishedChanges: true },
              }
            : prev,
        )
        setSaveState("idle")
      } catch (error) {
        setSaveState("error")
        toast.error(error instanceof Error ? error.message : "Could not save settings.")
        throw error
      }
    },
    [syncSavedDraft],
  )

  const saveAndPublish = useCallback(async () => {
    if (!state || !canSaveAndPublish) {
      return
    }
    setSaveState("saving")
    const draftPayload = {
      website: state.draft.website,
      formConfig: state.draft.formConfig,
      settings: state.draft.settings,
    }
    const task = saveQueue.current.then(async () => {
      try {
        if (hasUnsavedChanges) {
          await savePortalBuilderDraft(draftPayload)
        }
        const publishResult = await publishPortalBuilder()
        await refresh({ silent: true })
        setSaveState("saved")
        if (publishResult.liveSiteCacheInvalidated === false) {
          toast.warning(
            "Published to the database, but the public admissions site cache could not be refreshed. Check ADMISSION_PORTAL_REVALIDATE_* on the API and admissions app, then publish again.",
          )
        } else {
          toast.success("Saved and published.")
        }
      } catch (error) {
        setSaveState("error")
        toast.error(error instanceof Error ? error.message : "Save and publish failed.")
        throw error
      }
    })
    saveQueue.current = task.catch(() => undefined)
    await task
  }, [canSaveAndPublish, hasUnsavedChanges, refresh, state])

  const value = useMemo(
    () => ({
      loading,
      apiAvailable,
      state,
      saveState,
      hasUnsavedChanges,
      previewViewport,
      setPreviewViewport,
      refresh,
      patchDraft,
      persistDraft,
      saveAndPublish,
      canSaveAndPublish,
    }),
    [
      apiAvailable,
      canSaveAndPublish,
      hasUnsavedChanges,
      loading,
      patchDraft,
      persistDraft,
      previewViewport,
      refresh,
      saveAndPublish,
      saveState,
      state,
    ],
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