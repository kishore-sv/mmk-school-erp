# Technical SEO — MMK landing site

App: `websites/landing` (Next.js 16 App Router).

## Metadata architecture

- **Root defaults:** `src/lib/seo/create-metadata.ts` → `rootLayoutMetadata()` in `src/app/layout.tsx`
- **Per page:** `createMetadata({ title, description, path })` on each `app/**/page.tsx`
- **Central copy defaults:** `src/config/seo.ts`
- **Site identity:** `src/config/site.ts`

Rules:

- One canonical per indexable page via `alternates.canonical`
- `metadataBase` from `siteConfig.url` (production: `https://www.mmkerp.com`)
- Open Graph + Twitter `summary_large_image`; default image from `app/opengraph-image.tsx` (1200×630)
- No `meta keywords`
- Google site verification: set `GOOGLE_SITE_VERIFICATION` in production only (`rootLayoutMetadata`)

## Sitemap

- File: `src/app/sitemap.ts` → `buildSitemap()` in `src/lib/seo/public-routes.ts`
- URL: `https://www.mmkerp.com/sitemap.xml`
- Includes static marketing routes plus module, feature, integration, and solution detail slugs
- Excludes: login apps, APIs, admin portals (not part of this app)
- Entries are absolute HTTPS URLs only; no `priority` / `changeFrequency` / synthetic `lastModified`

## Robots

- File: `src/app/robots.ts`
- Production: `Allow: /` + sitemap reference
- Non-production (`VERCEL_ENV` ≠ `production`) or `ALLOW_INDEXING=false`: `Disallow: /`

## Canonical host enforcement

- `src/proxy.ts` — legacy marketing hosts and apex `mmkerp.com` → `www.mmkerp.com`

## Structured data (JSON-LD)

Rendered in root layout and selected pages via `src/lib/seo/schema.tsx`:

| Type | Where |
| --- | --- |
| Organization | Root layout |
| WebSite | Root layout |
| SoftwareApplication | Root layout |
| FAQPage | Home, FAQ, Pricing (visible FAQ content only) |
| BreadcrumbList | Available via `breadcrumbJsonLd` where breadcrumbs are shown |

No fabricated ratings, prices, or reviews.

## Environment

See `websites/landing/.env.example`.