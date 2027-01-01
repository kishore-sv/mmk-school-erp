declare global {
  namespace Express {
    interface Request {
      requestId: string
      platformAdmin?: {
        id: string
        email: string
        name: string
        status: "active" | "disabled"
        mustChangePassword: boolean
      }
      platformSessionId?: string
      schoolAdmin?: {
        id: string
        email: string
        name: string
        status: "pending_invitation" | "active" | "disabled" | "suspended"
        mustChangePassword: boolean
        showSuperAdminWelcome: boolean
        schoolId: string
        schoolCode: string
        schoolName: string
        schoolLogoUrl: string | null
      }
      schoolSessionId?: string
      portalUser?: {
        role: "teacher" | "student" | "parent"
        accountId: string
        entityId: string
        loginUsername: string
        displayName: string
        subtitle: string
        mustChangePassword: boolean
        schoolId: string
        schoolCode: string
        schoolName: string
        schoolLogoUrl: string | null
        selectedStudent?: {
          studentId: string
          displayName: string
          classLabel: string | null
          sectionLabel: string | null
          isPrimary: boolean
        } | null
        linkedChildren?: Array<{
          studentId: string
          displayName: string
          classLabel: string | null
          sectionLabel: string | null
          isPrimary: boolean
        }>
      }
      portalSessionId?: string
      portalRole?: "teacher" | "student" | "parent" | "driver"
      portalClaims?: import("../features/school/portal-auth/token").PortalAccessClaims
      portalAccount?: import("../features/school/portal-auth/account-lookup").ResolvedPortalAccount
      portalSession?: import("../features/school/portal-auth/repository").PortalSession
      admissionApplicantId?: string
      tenantApp?: import("../tenant/host").TenantApp
      school?: {
        id: string
        tenantId: string
        tenantKey: string
        tenantStatus: "active" | "archived"
        schoolCode: string
        name: string
        status: "active" | "suspended" | "archived"
        email: string
        phone: string
        website: string | null
        description: string | null
        logoStorageKey: string | null
        bannerStorageKey: string | null
        addressLine1: string
        addressLine2: string | null
        city: string
        state: string
        postalCode: string
        country: string
        schoolType: string
        board: string | null
        timezone: string
        defaultLanguage: string
      }
    }
  }
}

export {}
