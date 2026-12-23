import type { RequestHandler } from "express"

import { ApiError } from "../platform/errors"
import type { HelpClientPlatform, PortalHelpRole } from "./help.types"
import { portalRoleToAudience } from "./help.types"
import * as articles from "./help-articles.service"
import * as feedback from "./help-feedback.service"
import { helpFeedbackSchema } from "./help-feedback.schemas"
import * as supportSettings from "./support-settings.service"

function schoolOf(req: Parameters<RequestHandler>[0]) {
  if (!req.school) {
    throw new ApiError(404, "NOT_FOUND", "Not found.")
  }
  return req.school
}

function portalRole(req: Parameters<RequestHandler>[0]): PortalHelpRole {
  const role = req.portalRole
  if (role !== "teacher" && role !== "student" && role !== "parent") {
    throw new ApiError(403, "FORBIDDEN", "Not allowed.")
  }
  return role
}

function portalUserId(req: Parameters<RequestHandler>[0]): string {
  if (!req.portalUser) {
    throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.")
  }
  return req.portalUser.accountId
}

function clientPlatform(req: Parameters<RequestHandler>[0]): HelpClientPlatform {
  const hint = (req.query.platform as string | undefined)?.toLowerCase()
  if (hint === "mobile") return "mobile"
  const header = req.get("x-mmk-client")?.toLowerCase()
  return header === "mobile" ? "mobile" : "web"
}

function routeParam(value: string | string[] | undefined): string {
  const raw = Array.isArray(value) ? value[0] : value
  if (!raw) {
    throw new ApiError(400, "VALIDATION_ERROR", "Route parameter is required.")
  }
  return raw
}

export const portalSupportContact: RequestHandler = async (req, res, next) => {
  try {
    const contact = await supportSettings.getPublicSupportContactForSchool(schoolOf(req).id)
    res.status(200).json({ contact })
  } catch (error) {
    next(error)
  }
}

export const portalHelpSummary: RequestHandler = async (req, res, next) => {
  try {
    const role = portalRole(req)
    const summary = await articles.getPortalHelpSummary(role, clientPlatform(req))
  const contact = await supportSettings.getPublicSupportContactForSchool(schoolOf(req).id)
    res.status(200).json({ ...summary, contact })
  } catch (error) {
    next(error)
  }
}

export const portalSearchArticles: RequestHandler = async (req, res, next) => {
  try {
    const role = portalRole(req)
    const q = typeof req.query.q === "string" ? req.query.q : ""
    const results = await articles.searchPublishedArticles({
      audience: portalRoleToAudience(role),
      client: clientPlatform(req),
      query: q,
    })
    res.status(200).json({ articles: results })
  } catch (error) {
    next(error)
  }
}

export const portalGetArticle: RequestHandler = async (req, res, next) => {
  try {
    const role = portalRole(req)
    const article = await articles.getPublishedArticleBySlug({
      audience: portalRoleToAudience(role),
      client: clientPlatform(req),
      slug: routeParam(req.params.slug),
    })
    res.status(200).json({ article })
  } catch (error) {
    next(error)
  }
}

export const portalListArticles: RequestHandler = async (req, res, next) => {
  try {
    const role = portalRole(req)
    const categorySlug = typeof req.query.category === "string" ? req.query.category : undefined
    const list = await articles.listPublishedArticles({
      audience: portalRoleToAudience(role),
      client: clientPlatform(req),
      categorySlug,
      faqOnly: req.query.faq === "1",
    })
    res.status(200).json({ articles: list })
  } catch (error) {
    next(error)
  }
}

export const portalSubmitFeedback: RequestHandler = async (req, res, next) => {
  try {
    const school = schoolOf(req)
    const body = helpFeedbackSchema.parse(req.body)
    const result = await feedback.submitArticleFeedback({
      articleId: routeParam(req.params.id),
      schoolId: school.id,
      helpful: body.helpful,
      comment: body.comment?.trim() ? body.comment.trim() : null,
      actorKind: "portal_user",
      actorId: portalUserId(req),
    })
    res.status(201).json(result)
  } catch (error) {
    next(error)
  }
}