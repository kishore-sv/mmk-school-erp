# Landing site domain migration

## Canonical public website

| Setting | Value |
| --- | --- |
| Official URL | `https://www.mmkerp.com` |
| Preferred host | `www.mmkerp.com` |
| Protocol | HTTPS only |
| Previous marketing URL | `https://mmkerp.tech` |

Configuration lives in `websites/landing/src/lib/seo/site-url.ts` and `websites/landing/src/config/site.ts`. Production metadata, sitemap, robots, JSON-LD, and canonical tags use `resolveSiteUrl()` (defaults to `https://www.mmkerp.com` when `NODE_ENV=production`).

Set `NEXT_PUBLIC_SITE_URL=https://www.mmkerp.com` in production hosting.

## In-application redirects

When **all** of the following hostnames point at the **same** landing deployment (e.g. Vercel project with multiple domains attached), `websites/landing/src/proxy.ts` issues **308** redirects to `https://www.mmkerp.com` preserving path and query:

- `mmkerp.tech`
- `www.mmkerp.tech`
- `mmkerp.com` (apex)

Local development and `*.vercel.app` preview hosts are not redirected.

## DNS / hosting (manual)

Next.js code does **not** configure DNS. Operators must:

1. Point `www.mmkerp.com` to the landing deployment (CNAME or A/ALIAS per host).
2. Point apex `mmkerp.com` to the host and rely on platform apex → www redirect **or** on middleware when apex hits this app.
3. If `mmkerp.tech` is still owned, point `mmkerp.tech` and `www.mmkerp.tech` to the same deployment so middleware can redirect, **or** configure **301** at CDN/DNS (Cloudflare, Vercel domain redirects, etc.).

Example targets (replace with platform-specific records):

- `www.mmkerp.com` → Vercel / hosting assignment for `websites/landing`
- `mmkerp.com` → apex redirect service or same project
- Legacy `mmkerp.tech` → same project or edge 301 rules

## Operational domains on `mmkerp.com`

Production defaults in code and `.env.example`:

| Area | Production URL pattern | Configuration |
| --- | --- | --- |
| Marketing site | `https://www.mmkerp.com` | `NEXT_PUBLIC_SITE_URL` (landing) |
| School admin | `{school-code}.admin.mmkerp.com` | `SCHOOL_ADMIN_PRODUCTION_BASE_DOMAIN=admin.mmkerp.com` |
| Teacher/student/parent portal | `{school-code}.mmkerp.com` | `SCHOOL_PORTAL_PRODUCTION_BASE_DOMAIN=mmkerp.com` |
| Blog | `https://blogs.mmkerp.com` | `websites/landing/src/config/site.ts` |
| Admissions demo | `https://demo.admissions.mmkerp.com` | `websites/landing/src/config/site.ts` |
| Transactional email | `noreply@mmkerp.com`, `support@mmkerp.com` | `EMAIL_FROM`, `SUPPORT_EMAIL` in `server/src/config/env.ts` |

Configure wildcard DNS (`*.mmkerp.com`, `*.admin.mmkerp.com`) and TLS at the host. School tenant labels must not collide with reserved hosts (`www`, `blogs`, `demo`, etc.).

## Legacy `mmkerp.tech` tenant and email cutover

After `.com` records are live:

1. Redirect old school URLs (`{code}.mmkerp.tech`, `{code}.admin.mmkerp.tech`) to the matching `.com` host (308).
2. Update production environment variables on server, worker, school-admin, and portal deploys.
3. Re-verify Resend (or SMTP) sending domain for `mmkerp.com` and retire `@mmkerp.tech` from `EMAIL_FROM` in live env.
4. Update stored school login links if any schools were provisioned with `.tech` URLs in the database (re-provision or manual fix).

## Verification checklist

- [ ] `https://www.mmkerp.com/` serves the homepage
- [ ] `https://mmkerp.com/pricing` → `https://www.mmkerp.com/pricing` (301/308)
- [ ] `https://mmkerp.tech/contact` → `https://www.mmkerp.com/contact` (if legacy DNS attached)
- [ ] View-source: canonical links use `https://www.mmkerp.com/...`
- [ ] No `mmkerp.tech` in production `<link rel="canonical">` or Open Graph URLs