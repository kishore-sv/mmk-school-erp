"use client"

import { useState } from "react"

import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"

import { usePortalBuilder } from "./portal-builder-context"

export function PortalBuilderSaveBar() {
  const { saveAndPublish, saveState, canSaveAndPublish, hasUnsavedChanges, state } = usePortalBuilder()
  const [confirmOpen, setConfirmOpen] = useState(false)
  const saving = saveState === "saving"
  const statusText =
    saving
      ? "Updating live site…"
      : hasUnsavedChanges
        ? "You have unsaved changes."
        : saveState === "saved"
          ? "Live site updated."
          : "No pending changes."
  const label = saving ? "Saving…" : saveState === "saved" ? "Saved and published" : "Save and publish"

  return (
    <>
      <div className="flex flex-wrap items-center justify-end gap-2 border-b pb-3">
        <span className="text-muted-foreground mr-auto text-sm">{statusText}</span>
        <Button type="button" disabled={!canSaveAndPublish || saving} onClick={() => setConfirmOpen(true)}>
          {label}
        </Button>
      </div>
      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Save and publish to the live site?</DialogTitle>
            <DialogDescription>
              Your changes will go live on{" "}
              {state?.urls.publicUrl ? (
                <span className="text-foreground font-medium">{state.urls.publicUrl}</span>
              ) : (
                "the public admissions website"
              )}
              . Parents will see the updated website, settings, and application form immediately.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setConfirmOpen(false)} disabled={saving}>
              Cancel
            </Button>
            <Button
              type="button"
              disabled={saving}
              onClick={async () => {
                try {
                  await saveAndPublish()
                  setConfirmOpen(false)
                } catch {
                  // Error toast is shown in context; keep dialog open for retry.
                }
              }}
            >
              {saving ? "Publishing…" : "Save and publish"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}