export type PortalRole = "teacher" | "student" | "parent"

export type LinkedChild = {
  studentId: string
  displayName: string
  classLabel: string | null
  sectionLabel: string | null
  isPrimary: boolean
  photoUrl: string | null
}

export type PortalUser = {
  role: PortalRole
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
  profilePhotoUrl: string | null
  selectedStudent?: LinkedChild | null
  linkedChildren?: LinkedChild[]
}

export type MobileSession = {
  accessToken: string
  refreshToken: string
  accessTokenExpiresIn: number
  absoluteExpiresAt: string
}

export type PublicSchool = {
  schoolCode: string
  name: string
  logoUrl: string | null
  status: string
}