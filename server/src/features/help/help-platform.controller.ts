import type { RequestHandler } from "express"

import { ApiError } from "../platform/errors"
import { helpArticleUpsertSchema } from "./help-admin.schemas"
import * as adminHelp from "./help-admin.service"

function platformAdminOf(req: Parameters<RequestHandler>[0]) {
  if (!req.platformAdmin) {
    throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.")
  }
  return req.platformAdmin
}

export const platformListCategories: RequestHandler = async (_req, res, next) => {
  try {
    const categories = await adminHelp.listCategoriesForAdmin()
    res.status(200).json({ categories })
  } catch (error) {
    next(error)
  }
}

export const platformListArticles: RequestHandler = async (_req, res, next) => {
  try {
    const articles = await adminHelp.listArticlesForAdmin()
    res.status(200).json({ articles })
  } catch (error) {
    next(error)
  }
}

export const platformGetArticle: RequestHandler = async (req, res, next) => {
  try {
    const article = await adminHelp.getArticleForAdmin(req.params.id!)
    res.status(200).json({ article })
  } catch (error) {
    next(error)
  }
}

export const platformCreateArticle: RequestHandler = async (req, res, next) => {
  try {
    const admin = platformAdminOf(req)
    const body = helpArticleUpsertSchema.parse(req.body)
    const article = await adminHelp.createArticle(admin.id, body)
    res.status(201).json({ article })
  } catch (error) {
    next(error)
  }
}

export const platformUpdateArticle: RequestHandler = async (req, res, next) => {
  try {
    const admin = platformAdminOf(req)
    const body = helpArticleUpsertSchema.parse(req.body)
    const article = await adminHelp.updateArticle(admin.id, req.params.id!, body)
    res.status(200).json({ article })
  } catch (error) {
    next(error)
  }
}

export const platformPublishArticle: RequestHandler = async (req, res, next) => {
  try {
    const admin = platformAdminOf(req)
    const article = await adminHelp.setArticlePublished(admin.id, req.params.id!, true)
    res.status(200).json({ article })
  } catch (error) {
    next(error)
  }
}

export const platformUnpublishArticle: RequestHandler = async (req, res, next) => {
  try {
    const admin = platformAdminOf(req)
    const article = await adminHelp.setArticlePublished(admin.id, req.params.id!, false)
    res.status(200).json({ article })
  } catch (error) {
    next(error)
  }
}