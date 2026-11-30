import { Router } from "express"

import { authRouter } from "./auth/auth.routes"
import { requirePasswordChanged, requirePlatformAdmin } from "./auth/auth.middleware"
import { dashboardRouter } from "./dashboard/dashboard.routes"
import { schoolsRouter } from "./schools/schools.routes"
import { platformRealtimeRouter } from "../realtime/realtime.routes"

export const platformRouter = Router()

platformRouter.use("/auth", authRouter)
platformRouter.use("/schools", schoolsRouter)
platformRouter.use("/dashboard", dashboardRouter)
platformRouter.use("/realtime", requirePlatformAdmin, requirePasswordChanged, platformRealtimeRouter)
