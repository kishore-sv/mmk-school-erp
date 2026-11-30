"use client"

import Link from "next/link"
import { useCallback, useEffect, useState } from "react"

import { ConfirmDialog } from "@/components/confirm-dialog"
import { ListEmptyState } from "@/components/list-empty-state"
import { StatusBadge } from "@/components/status-badge"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { api } from "@/lib/api"
import { formatDisplayDateTime } from "@/lib/format-display-date"
import { notifyApiFailure, notifySuccess } from "@/lib/notify"
import { IconKey } from "@tabler/icons-react"

import { formatDurationSeconds } from "./format-duration"

type SecurityOverview = {
  policy: {
    accessTokenTtlSeconds: number
    idleTimeoutSeconds: number
    absoluteTimeoutSeconds: number
    multiFactorEnabled: false
  }
  account: {
    lastLoginAt: string | null
    mustChangePassword: boolean
  }
  sessions: Array<{
    id: string
    status: "active" | "expired" | "revoked"
    current: boolean
    createdAt: string
    lastUsedAt: string | null
    expiresAt: string
    absoluteExpiresAt: string
    revokedAt: string | null
    ipAddress: string | null
    userAgent: string | null
  }>
}

function sessionStatusLabel(status: SecurityOverview["sessions"][number]["status"]): string {
  switch (status) {
    case "active":
      return "Active"
    case "expired":
      return "Expired"
    case "revoked":
      return "Signed out"
  }
}

function summarizeAgent(value: string | null): string {
  if (!value?.trim()) {
    return "Unknown browser"
  }
  const trimmed = value.trim()
  if (trimmed.length <= 72) {
    return trimmed
  }
  return `${trimmed.slice(0, 69)}…`
}

export function SecuritySettings() {
  const [overview, setOverview] = useState<SecurityOverview | null>(null)
  const [loading, setLoading] = useState(true)
  const [pending, setPending] = useState(false)
  const [revokeSessionId, setRevokeSessionId] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const result = await api<SecurityOverview>("/auth/sessions")
      setOverview(result)
    } catch (caught) {
      notifyApiFailure(caught, "Security settings could not be loaded")
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  async function confirmRevoke() {
    if (!revokeSessionId) {
      return
    }
    setPending(true)
    try {
      const result = await api<{ currentSessionRevoked: boolean }>(`/auth/sessions/${revokeSessionId}`, {
        method: "DELETE",
      })
      notifySuccess("Session was signed out")
      setRevokeSessionId(null)
      if (result.currentSessionRevoked) {
        window.location.href = "/login"
        return
      }
      await load()
    } catch (caught) {
      notifyApiFailure(caught, "The session was not signed out")
    } finally {
      setPending(false)
    }
  }

  if (loading && !overview) {
    return <p className="text-muted-foreground text-sm">Loading security settings…</p>
  }

  if (!overview) {
    return (
      <ListEmptyState
        title="Security settings are unavailable"
        description="Sign in again or refresh the page."
      />
    )
  }

  const activeSessions = overview.sessions.filter((session) => session.status === "active")

  return (
    <div className="flex flex-col gap-6">
      <PolicyCards overview={overview} />

      <Card>
        <CardHeader className="flex flex-row items-start justify-between gap-4 space-y-0">
          <div>
            <CardTitle>Active sessions</CardTitle>
            <CardDescription>
              Each browser or device keeps its own session. Sign out unfamiliar sessions; your current session is marked.
            </CardDescription>
          </div>
          <Button variant="outline" nativeButton={false} render={<Link href="/account/password" />}>
            <IconKey />
            Change password
          </Button>
        </CardHeader>
        <CardContent>
          {activeSessions.length === 0 ? (
            <ListEmptyState
              title="No active sessions"
              description="Only expired or signed-out sessions remain on record."
            />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Device</TableHead>
                  <TableHead>Network</TableHead>
                  <TableHead>Last activity</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {activeSessions.map((session) => (
                  <TableRow key={session.id}>
                    <TableCell>
                      <div className="flex flex-col gap-1">
                        <span className="font-medium">{summarizeAgent(session.userAgent)}</span>
                        <span className="text-muted-foreground text-xs">
                          Started {formatDisplayDateTime(session.createdAt)}
                        </span>
                      </div>
                    </TableCell>
                    <TableCell className="text-muted-foreground text-sm">{session.ipAddress ?? "-"}</TableCell>
                    <TableCell className="text-sm">
                      {session.lastUsedAt ? formatDisplayDateTime(session.lastUsedAt) : "-"}
                    </TableCell>
                    <TableCell>
                      <SessionBadges session={session} />
                    </TableCell>
                    <TableCell className="text-right">
                      {session.current ? (
                        <span className="text-muted-foreground text-sm">Current session</span>
                      ) : (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={pending}
                          onClick={() => setRevokeSessionId(session.id)}
                        >
                          Sign out
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <ConfirmDialog
        open={Boolean(revokeSessionId)}
        onOpenChange={(open) => {
          if (!open && !pending) {
            setRevokeSessionId(null)
          }
        }}
        title="Sign out this session?"
        description="The device must sign in again to use School Admin."
        confirmLabel="Sign out session"
        pending={pending}
        onConfirm={() => void confirmRevoke()}
      />
    </div>
  )
}

function PolicyCards({ overview }: { overview: SecurityOverview }) {
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle>Session policy</CardTitle>
          <CardDescription>Timeouts configured for this school admin portal.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-2 text-sm">
          <p>
            Access token: <span className="font-medium">{formatDurationSeconds(overview.policy.accessTokenTtlSeconds)}</span>
          </p>
          <p>
            Idle timeout: <span className="font-medium">{formatDurationSeconds(overview.policy.idleTimeoutSeconds)}</span>
          </p>
          <p>
            Maximum session length:{" "}
            <span className="font-medium">{formatDurationSeconds(overview.policy.absoluteTimeoutSeconds)}</span>
          </p>
          <p className="text-muted-foreground text-xs">
            Idle time extends on activity until the maximum length is reached.
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Account security</CardTitle>
          <CardDescription>Password and second-factor options.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3 text-sm">
          <p>
            Last sign-in:{" "}
            <span className="font-medium">
              {overview.account.lastLoginAt ? formatDisplayDateTime(overview.account.lastLoginAt) : "Not recorded"}
            </span>
          </p>
          <p>
            Password rules: at least 8 characters with a letter and a number. Previous passwords cannot be reused.
          </p>
          <p className="flex flex-wrap items-center gap-2">
            Multi-factor authentication:
            <Badge variant="secondary">Not enabled in this milestone</Badge>
          </p>
        </CardContent>
      </Card>
    </div>
  )
}

function SessionBadges({ session }: { session: SecurityOverview["sessions"][number] }) {
  return (
    <div className="flex flex-wrap gap-2">
      <StatusBadge value={sessionStatusLabel(session.status)} />
      {session.current ? <Badge variant="outline">Current</Badge> : null}
    </div>
  )
}