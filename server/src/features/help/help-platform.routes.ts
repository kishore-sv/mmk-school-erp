import { Router } from "express"

import { requireCsrf, requireOrigin, requirePasswordChanged, requirePlatformAdmin } from "../platform/auth/auth.middleware"
import * as controller from "./help-platform.controller"

export const platformHelpRouter = Router()

platformHelpRouter.use(requirePlatformAdmin, requirePasswordChanged)
platformHelpRouter.get("/categories", controller.platformListCategories)
platformHelpRouter.get("/articles", controller.platformListArticles)
platformHelpRouter.get("/articles/:id", controller.platformGetArticle)
platformHelpRouter.post("/articles", requireOrigin, requireCsrf, controller.platformCreateArticle)
platformHelpRouter.patch("/articles/:id", requireOrigin, requireCsrf, controller.platformUpdateArticle)
platformHelpRouter.post("/articles/:id/publish", requireOrigin, requireCsrf, controller.platformPublishArticle)
platformHelpRouter.post("/articles/:id/unpublish", requireOrigin, requireCsrf, controller.platformUnpublishArticle)