import { Router } from "express"

import { analyticsRouter } from "./analytics/analytics.routes"
import { platformAuditRouter } from "./audit/audit.routes"
import { authRouter } from "./auth/auth.routes"
import { requirePasswordChanged, requirePlatformAdmin } from "./auth/auth.middleware"
import { dashboardRouter } from "./dashboard/dashboard.routes"
import { schoolsRouter } from "./schools/schools.routes"
import { monitoringRouter } from "./monitoring/monitoring.routes"
import { paymentGatewaysRouter } from "./payment-gateways/payment-gateways.routes"
import { settingsRouter } from "./settings/settings.routes"
import { platformRealtimeRouter } from "../realtime/realtime.routes"
import { platformHelpRouter } from "../help/help-platform.routes"

export const platformRouter = Router()

platformRouter.use("/auth", authRouter)
platformRouter.use("/schools", schoolsRouter)
platformRouter.use("/dashboard", dashboardRouter)
platformRouter.use("/analytics", analyticsRouter)
platformRouter.use("/audit-events", platformAuditRouter)
platformRouter.use("/monitoring", monitoringRouter)
platformRouter.use("/settings", settingsRouter)
platformRouter.use("/payment-gateways", paymentGatewaysRouter)
platformRouter.use("/realtime", requirePlatformAdmin, requirePasswordChanged, platformRealtimeRouter)
platformRouter.use("/help", platformHelpRouter)
