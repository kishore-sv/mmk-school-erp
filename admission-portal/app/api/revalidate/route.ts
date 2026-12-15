import { revalidateTag } from "next/cache"
import { NextResponse } from "next/server"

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
  revalidateTag(`admission-public:${schoolCode}`, "max")
  if (body?.publicationVersion != null) {
    revalidateTag(`admission-public:${schoolCode}:v${body.publicationVersion}`, "max")
  }
  return NextResponse.json({ revalidated: true })
}