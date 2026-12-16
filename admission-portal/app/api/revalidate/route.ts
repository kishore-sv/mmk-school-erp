import { revalidatePath, revalidateTag, updateTag } from "next/cache"
import { NextResponse } from "next/server"

/** Public marketing routes under `app/(site)/` */
const PUBLIC_SITE_PATHS = ["", "/about", "/academics", "/facilities", "/gallery", "/admissions", "/contact"] as const

/** Applicant portal routes that also read cached public context */
const APPLICANT_PORTAL_PATHS = ["/portal", "/portal/applications", "/portal/applications/new", "/portal/payments", "/portal/queries"] as const

export async function POST(request: Request) {
  const secret = process.env.ADMISSION_PORTAL_REVALIDATE_SECRET
  if (!secret) {
    return NextResponse.json({ error: "Revalidation is not configured." }, { status: 503 })
  }
  const auth = request.headers.get("authorization")
  if (auth !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 })
  }
  const body = (await request.json().catch(() => null)) as { schoolCode?: string; publicationVersion?: number } | null
  const schoolCode = body?.schoolCode?.trim().toLowerCase()
  if (!schoolCode) {
    return NextResponse.json({ error: "schoolCode is required." }, { status: 400 })
  }
  const tag = `admission-public:${schoolCode}`
  updateTag(tag)
  revalidateTag(tag, "max")
  if (body?.publicationVersion != null) {
    const versionTag = `${tag}:v${body.publicationVersion}`
    updateTag(versionTag)
    revalidateTag(versionTag, "max")
  }
  for (const path of PUBLIC_SITE_PATHS) {
    revalidatePath(path, "page")
  }
  for (const path of APPLICANT_PORTAL_PATHS) {
    revalidatePath(path, "page")
  }
  revalidatePath("/", "layout")
  revalidatePath("/portal", "layout")
  return NextResponse.json({ revalidated: true })
}