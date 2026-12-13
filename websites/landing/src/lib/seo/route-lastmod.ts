import { execSync } from "node:child_process"
import { existsSync, statSync } from "node:fs"
import path from "node:path"

const projectRoot = process.cwd()

const CATALOG_SEGMENTS = ["modules", "features", "integrations", "solutions"] as const

/** Extra source files that affect visible page content beyond the route `page.tsx`. */
const routeContentFiles: Record<string, string[]> = {
  "": [
    "src/components/home/home-page.tsx",
    "src/data/faqs.ts",
  ],
  "/changelog": ["src/data/changelog.ts", "src/components/marketing/changelog-layout.tsx"],
  "/faq": ["src/data/faqs.ts"],
  "/pricing": ["src/data/faqs.ts"],
  "/showcase": ["src/data/showcase-users.ts", "src/components/marketing/showcase-page.tsx"],
  "/resources": ["src/data/videos.ts"],
  "/brochure": ["public/mmk-school-erp-brochure.pdf"],
}

const publicAssetFiles: Record<string, string> = {
  "/mmk-school-erp-brochure.pdf": "public/mmk-school-erp-brochure.pdf",
}

function routePageFile(routePath: string): string {
  if (routePath === "") return "src/app/page.tsx"
  return `src/app${routePath}/page.tsx`
}

function sourceFilesForRoute(routePath: string): string[] {
  const segments = routePath.split("/").filter(Boolean)
  const files = new Set<string>()

  if (segments.length === 2 && CATALOG_SEGMENTS.includes(segments[0] as (typeof CATALOG_SEGMENTS)[number])) {
    const segment = segments[0]
    files.add(`src/app/${segment}/[slug]/page.tsx`)
    files.add(`src/data/${segment}.ts`)
    if (segment === "modules" || segment === "features") {
      files.add(`src/components/catalog/${segment === "modules" ? "module" : "feature"}-view.tsx`)
    }
    return [...files]
  }

  files.add(routePageFile(routePath))
  for (const extra of routeContentFiles[routePath] ?? []) files.add(extra)
  return [...files]
}

function gitLastCommitIso(relativePath: string): string | null {
  const absolutePath = path.join(projectRoot, relativePath)
  if (!existsSync(absolutePath)) return null

  try {
    const iso = execSync(`git log -1 --format=%cI -- ${relativePath}`, {
      cwd: projectRoot,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim()
    return iso || null
  } catch {
    return null
  }
}

function fileModified(absolutePath: string): Date | null {
  if (!existsSync(absolutePath)) return null
  return statSync(absolutePath).mtime
}

export function lastModifiedForPublicAsset(assetPath: string): Date {
  const relativePath = publicAssetFiles[assetPath]
  if (!relativePath) return new Date("2025-11-01")

  const iso = gitLastCommitIso(relativePath)
  if (iso) return new Date(iso)
  const mtime = fileModified(path.join(projectRoot, relativePath))
  return mtime ?? new Date("2025-11-01")
}

export function lastModifiedForRoute(routePath: string): Date {
  const files = sourceFilesForRoute(routePath)
  let latest = 0

  for (const relativePath of files) {
    const iso = gitLastCommitIso(relativePath)
    if (iso) {
      latest = Math.max(latest, new Date(iso).getTime())
      continue
    }
    const mtime = fileModified(path.join(projectRoot, relativePath))
    if (mtime) latest = Math.max(latest, mtime.getTime())
  }

  return latest > 0 ? new Date(latest) : new Date("2025-11-01")
}