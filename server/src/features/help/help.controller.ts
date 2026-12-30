import type { RequestHandler } from "express"

import { ApiError } from "../platform/errors"
import type { HelpClientPlatform } from "./help.types"
import * as articles from "./help-articles.service"
import * as feedback from "./help-feedback.service"
import { helpFeedbackSchema } from "./help-feedback.schemas"
import { getPlatformSupportContact } from "./help-platform-support.service"
import { supportSettingsUpdateSchema } from "./support-settings.schemas"
import * as supportSettings from "./support-settings.service"
import * as tutorialMedia from "./help-tutorial-media.service"

function schoolOf(req: Parameters<RequestHandler>[0]) {
  if (!req.school) {
    throw new ApiError(404, "NOT_FOUND", "Not found.")
  }
  return req.school
}

function adminOf(req: Parameters<RequestHandler>[0]) {
  if (!req.schoolAdmin) {
    throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.")
  }
  return req.schoolAdmin
}

function meta(req: Parameters<RequestHandler>[0]) {
  return {
    ipAddress: req.ip ?? null,
    userAgent: req.get("user-agent") ?? null,
    correlationId: req.requestId ?? null,
  }
}

function clientPlatform(req: Parameters<RequestHandler>[0]): HelpClientPlatform {
  const hint = (req.query.platform as string | undefined)?.toLowerCase()
  if (hint === "mobile") return "mobile"
  if (hint === "web") return "web"
  const header = req.get("x-mmk-client")?.toLowerCase()
  return header === "mobile" ? "mobile" : "web"
}

export const getSupportSettings: RequestHandler = async (req, res, next) => {
  try {
    res.status(200).json({ settings: await supportSettings.getSupportSettingsForAdmin(schoolOf(req)) })
  } catch (error) {
    next(error)
  }
}

export const patchSupportSettings: RequestHandler = async (req, res, next) => {
  try {
    const school = schoolOf(req)
    const admin = adminOf(req)
    const body = supportSettingsUpdateSchema.parse(req.body)
    const settings = await supportSettings.updateSupportSettings(school, admin.id, body, meta(req))
    res.status(200).json({ settings })
  } catch (error) {
    next(error)
  }
}

export const getPlatformSupport: RequestHandler = async (_req, res, next) => {
  try {
    res.status(200).json({ support: getPlatformSupportContact() })
  } catch (error) {
    next(error)
  }
}

export const listSchoolAdminCategories: RequestHandler = async (req, res, next) => {
  try {
    const categories = await articles.listHelpCategories("school_admin")
    res.status(200).json({ categories })
  } catch (error) {
    next(error)
  }
}

export const listSchoolAdminArticles: RequestHandler = async (req, res, next) => {
  try {
    const categorySlug = typeof req.query.category === "string" ? req.query.category : undefined
    const faqOnly = req.query.faq === "1"
    const list = await articles.listPublishedArticles({
      audience: "school_admin",
      client: clientPlatform(req),
      categorySlug,
      faqOnly,
    })
    res.status(200).json({ articles: list })
  } catch (error) {
    next(error)
  }
}

export const searchSchoolAdminArticles: RequestHandler = async (req, res, next) => {
  try {
    const q = typeof req.query.q === "string" ? req.query.q : ""
    const results = await articles.searchPublishedArticles({
      audience: "school_admin",
      client: clientPlatform(req),
      query: q,
    })
    res.status(200).json({ articles: results })
  } catch (error) {
    next(error)
  }
}

export const streamSchoolAdminTutorialVideo: RequestHandler = async (req, res, next) => {
  try {
    schoolOf(req)
    adminOf(req)
    const fileName = req.params.fileName!
    await tutorialMedia.streamTutorialVideo(fileName, req, res)
  } catch (error) {
    next(error)
  }
}

export const getSchoolAdminArticle: RequestHandler = async (req, res, next) => {
  try {
    const slug = req.params.slug!
    const article = await articles.getPublishedArticleBySlug({
      audience: "school_admin",
      client: clientPlatform(req),
      slug,
    })
    res.status(200).json({ article })
  } catch (error) {
    next(error)
  }
}

export const recentSchoolAdminArticles: RequestHandler = async (req, res, next) => {
  try {
    const list = await articles.listRecentlyUpdated("school_admin", clientPlatform(req), 8)
    res.status(200).json({ articles: list })
  } catch (error) {
    next(error)
  }
}

export const submitSchoolAdminFeedback: RequestHandler = async (req, res, next) => {
  try {
    const school = schoolOf(req)
    const admin = adminOf(req)
    const body = helpFeedbackSchema.parse(req.body)
    const result = await feedback.submitArticleFeedback({
      articleId: req.params.id!,
      schoolId: school.id,
      helpful: body.helpful,
      comment: body.comment?.trim() ? body.comment.trim() : null,
      actorKind: "school_admin",
      actorId: admin.id,
    })
    res.status(201).json(result)
  } catch (error) {
    next(error)
  }
}