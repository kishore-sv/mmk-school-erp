"use client"

import { useCallback, useEffect, useState } from "react"

import { useAuthorization } from "@/components/authorization-provider"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { api } from "@/lib/api"

export function SuperAdminWelcomeDialog() {
  const { user, ready, reload } = useAuthorization()
  const [open, setOpen] = useState(false)
  const [pending, setPending] = useState(false)

  useEffect(() => {
    if (ready && user?.showSuperAdminWelcome) {
      setOpen(true)
    }
  }, [ready, user?.showSuperAdminWelcome])

  const dismiss = useCallback(async () => {
    if (pending) {
      return
    }
    setPending(true)
    try {
      await api("/auth/ack-super-admin-welcome", { method: "POST" })
      setOpen(false)
      await reload()
    } catch {
      setOpen(false)
    } finally {
      setPending(false)
    }
  }, [pending, reload])

  function onOpenChange(next: boolean) {
    if (!next) {
      void dismiss()
      return
    }
    setOpen(true)
  }

  if (!user?.showSuperAdminWelcome && !open) {
    return null
  }

  const firstName = user?.name.split(/\s+/)[0] ?? "there"

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="gap-0 overflow-hidden p-0 sm:max-w-md" showCloseButton={!pending}>
        <div className="flex flex-col items-center gap-4 bg-muted/40 px-6 pb-6 pt-8 text-center">
          <div className="flex flex-wrap items-center justify-center gap-3">
            <img src="/logo/mmk-wordmark.svg" alt="MMK School ERP" className="h-5 w-auto object-contain opacity-90" />
            {user?.schoolLogoUrl ? (
              <>
                <span className="text-muted-foreground/60" aria-hidden>
                  ·
                </span>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={user.schoolLogoUrl} alt="" className="h-9 w-9 rounded-md border bg-background object-contain" />
              </>
            ) : null}
          </div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/illustrations/hi.svg" alt="" className="h-28 w-28 text-primary" aria-hidden />
        </div>
        <div className="flex flex-col gap-4 px-6 pb-6 pt-2">
          <DialogHeader className="items-center text-center">
            <DialogTitle className="text-xl">Welcome, {firstName}</DialogTitle>
            <DialogDescription className="text-balance text-sm leading-relaxed">
              You are signed in as the super administrator for{" "}
              <span className="font-medium text-foreground">{user?.schoolName}</span>. Set up your school, invite other
              admins, and open modules when your team is ready.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="sm:justify-center">
            <Button type="button" className="min-w-36" disabled={pending} onClick={() => void dismiss()}>
              {pending ? "One moment…" : "Get started"}
            </Button>
          </DialogFooter>
        </div>
      </DialogContent>
    </Dialog>
  )
}