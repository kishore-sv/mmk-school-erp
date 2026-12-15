import type { IncomingMessage } from "node:http"

import { env } from "../config"
import { parseTenantHost, type TenantApp } from "../tenant/host"
import { hostFromRequest, resolveSchoolByCode, resolveSchoolFromHost } from "../middleware/tenant-host"
import { verifyAccessToken } from "../features/platform/auth/token"
import { requireActiveSession as requirePlatformSession } from "../features/platform/auth/auth.service"
import { readCookies as readPlatformCookies, ACCESS_COOKIE as PLATFORM_ACCESS_COOKIE } from "../features/platform/cookies"
import { verifySchoolAccessToken } from "../features/school/auth/token"
import { requireActiveSession as requireSchoolSession } from "../features/school/auth/auth.service"
import { readCookies as readSchoolCookies, ACCESS_COOKIE as SCHOOL_ACCESS_COOKIE } from "../features/school/cookies"
import { readPortalCookies, PORTAL_ACCESS_COOKIE } from "../features/school/portal-auth/cookies"
import { verifyPortalAccessToken } from "../features/school/portal-auth/token"
import * as portalService from "../features/school/portal-auth/service"
import type { RealtimeClientApp } from "./protocol"
import type { SocketPrincipal } from "./socket-types"
import { log } from "../utils/logger"
import { parseSocketDeviceId } from "./device-id"
import { and, eq } from "drizzle-orm"
import { getDb } from "../db"
import { chatConversationParticipants } from "../db/schema"

function parseCookieHeader(header: string | undefined): Record<string, string> {
  if (!header) {
    return {}
  }
  const out: Record<string, string> = {}
  for (const part of header.split(";")) {
    const [rawName, ...rest] = part.trim().split("=")
    if (!rawName || rest.length === 0) {
      continue
    }
    out[rawName] = decodeURIComponent(rest.join("="))
  }
  return out
}

function headerFromHandshake(request: IncomingMessage, name: string): string | undefined {
  const value = request.headers[name.toLowerCase()]
  if (Array.isArray(value)) {
    return value[0]
  }
  return value
}

function pseudoRequest(request: IncomingMessage) {
  return {
    header(name: string) {
      return headerFromHandshake(request, name)
    },
  }
}

/**
 * Socket.IO is often proxied from Next.js to the API with `Host: 127.0.0.1:4000`.
 * REST calls get `x-mmk-school-host` from middleware; handshake requests do not - use `Origin` instead.
 */
export function tenantHostFromSocketHandshake(request: IncomingMessage): string {
  const forwarded = headerFromHandshake(request, "x-mmk-school-host")
  if (forwarded?.trim()) {
    return forwarded.trim()
  }
  const origin = headerFromHandshake(request, "origin")
  if (origin) {
    try {
      return new URL(origin).host
    } catch {
      // ignore malformed Origin
    }
  }
  return headerFromHandshake(request, "host") ?? ""
}

function pseudoTenantSocketRequest(request: IncomingMessage) {
  const tenantHost = tenantHostFromSocketHandshake(request)
  return {
    header(name: string) {
      if (name.toLowerCase() === "x-mmk-school-host") {
        return tenantHost
      }
      return headerFromHandshake(request, name)
    },
  }
}

function appToTenantApp(app: RealtimeClientApp): TenantApp | null {
  if (app === "school_admin") {
    return "school-admin"
  }
  if (app === "portal" || app === "mobile") {
    return "portal"
  }
  return null
}

function tenantHostConfig() {
  return {
    schoolAdminLocalBaseDomain: env.SCHOOL_ADMIN_LOCAL_BASE_DOMAIN,
    schoolPortalLocalBaseDomain: env.SCHOOL_PORTAL_LOCAL_BASE_DOMAIN,
    schoolAdminProductionBaseDomain: env.SCHOOL_ADMIN_PRODUCTION_BASE_DOMAIN,
    schoolPortalProductionBaseDomain: env.SCHOOL_PORTAL_PRODUCTION_BASE_DOMAIN,
    schoolAdmissionsProductionBaseDomain: env.SCHOOL_ADMISSIONS_PRODUCTION_BASE_DOMAIN,
    schoolAdminLocalPort: env.SCHOOL_ADMIN_LOCAL_PORT,
    portalLocalPort: env.SCHOOL_PORTAL_LOCAL_PORT,
    admissionsLocalPort: env.SCHOOL_ADMISSIONS_LOCAL_PORT,
  }
}

export async function authenticateSocket(
  request: IncomingMessage,
  auth: { app?: unknown; token?: unknown; schoolCode?: unknown; deviceId?: unknown },
): Promise<SocketPrincipal | null> {
  const app = auth.app
  const deviceId = parseSocketDeviceId(auth.deviceId)
  if (app !== "platform_admin" && app !== "school_admin" && app !== "portal" && app !== "mobile") {
    return null
  }
  const cookieHeader = request.headers.cookie
  try {
    if (app === "platform_admin") {
      const cookies = readPlatformCookies(cookieHeader)
      const token = cookies[PLATFORM_ACCESS_COOKIE]
      if (!token) {
        return null
      }
      const claims = verifyAccessToken(token, env.PLATFORM_ACCESS_TOKEN_SECRET)
      if (!claims) {
        return null
      }
      await requirePlatformSession(claims.sid, claims.sub)
      return {
        app: "platform_admin",
        userId: claims.sub,
        sessionId: claims.sid,
        schoolId: null,
        tenantId: null,
        deviceId,
      }
    }

    const tenantApp = appToTenantApp(app)
    if (!tenantApp) {
      return null
    }

    let school = null
    if (app === "mobile") {
      const code = typeof auth.schoolCode === "string" ? auth.schoolCode : headerFromHandshake(request, "x-mmk-school-code")
      if (!code) {
        return null
      }
      school = await resolveSchoolByCode(code)
    } else {
      const req = pseudoTenantSocketRequest(request)
      const host = hostFromRequest(req)
      school = await resolveSchoolFromHost(host, tenantApp)
    }

    if (!school || school.status !== "active" || school.tenantStatus !== "active") {
      return null
    }

    if (app === "school_admin") {
      const cookies = readSchoolCookies(cookieHeader)
      const token = cookies[SCHOOL_ACCESS_COOKIE]
      if (!token) {
        return null
      }
      const claims = verifySchoolAccessToken(token, env.SCHOOL_ACCESS_TOKEN_SECRET)
      if (!claims || claims.sch !== school.id || claims.ten !== school.tenantId) {
        return null
      }
      await requireSchoolSession(school, claims.sid, claims.sub)
      return {
        app: "school_admin",
        userId: claims.sub,
        sessionId: claims.sid,
        schoolId: school.id,
        tenantId: school.tenantId,
        deviceId,
      }
    }

    const bearer =
      typeof auth.token === "string"
        ? auth.token
        : headerFromHandshake(request, "authorization")?.replace(/^Bearer\s+/i, "")
    const portalCookies = readPortalCookies(cookieHeader)
    const token = bearer || portalCookies[PORTAL_ACCESS_COOKIE]
    if (!token) {
      return null
    }
    const claims = verifyPortalAccessToken(token, env.SCHOOL_ACCESS_TOKEN_SECRET)
    if (!claims || claims.sch !== school.id || claims.ten !== school.tenantId) {
      return null
    }
    await portalService.requireActivePortalSession(school, claims.sid, claims.sub)
    return {
      app,
      userId: claims.sub,
      sessionId: claims.sid,
      schoolId: school.id,
      tenantId: school.tenantId,
      portalRole: claims.rol,
      portalEntityId: claims.eid,
      deviceId,
    }
  } catch (error) {
    log("warn", "socket authentication rejected", {
      app,
      error: error instanceof Error ? error.message : "unknown",
    })
    return null
  }
}

export async function conversationIdsForPrincipal(principal: SocketPrincipal): Promise<string[]> {
  if (!principal.schoolId || principal.app === "platform_admin") {
    return []
  }
  const kind =
    principal.app === "school_admin"
      ? "school_admin"
      : principal.portalRole === "teacher"
        ? "portal_teacher"
        : principal.portalRole === "student"
          ? "portal_student"
          : principal.portalRole === "parent"
            ? "portal_parent"
            : null
  if (!kind) {
    return []
  }
  const rows = await getDb()
    .select({ conversationId: chatConversationParticipants.conversationId })
    .from(chatConversationParticipants)
    .where(
      and(
        eq(chatConversationParticipants.schoolId, principal.schoolId),
        eq(chatConversationParticipants.recipientKind, kind),
        eq(chatConversationParticipants.recipientId, principal.userId),
      ),
    )
  return rows.map((row) => row.conversationId)
}

export function hostLooksValid(request: IncomingMessage, app: RealtimeClientApp): boolean {
  if (app === "platform_admin") {
    return true
  }
  const req = pseudoTenantSocketRequest(request)
  const host = hostFromRequest(req)
  const tenantApp = appToTenantApp(app)
  if (!tenantApp) {
    return false
  }
  const parsed = parseTenantHost(host, tenantHostConfig())
  return parsed.ok && parsed.app === tenantApp
}