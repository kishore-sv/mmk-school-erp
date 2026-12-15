# Google Search Console - school portals (`{code}.mmkerp.com`)

Each school’s teacher/student/parent portal is a **separate hostname** from `www.mmkerp.com`. Indexing is configured per tenant via public SEO settings and `robots.txt` / `sitemap.xml` on that hostname.

## What this codebase provides

- Public landing page at `https://{school-code}.mmkerp.com/`
- Role login pages at `/parent/login`, `/student/login`, `/teacher/login`
- Friendly aliases redirect to those routes (`/parent-login`, etc.)
- Per-tenant `https://{host}/sitemap.xml` and `https://{host}/robots.txt`
- Canonical URLs from verified primary portal hostname (default subdomain or verified custom domain)
- `noindex` on authenticated dashboard routes

## Recommended Search Console setup (per school or via domain property)

1. Add a **URL prefix** property for the school portal origin, e.g. `https://bharath.mmkerp.com/`.
2. Verify ownership (DNS TXT or HTML file - manual; not automated by MMK ERP).
3. Submit sitemap: `https://bharath.mmkerp.com/sitemap.xml`
4. Use URL inspection on `/`, `/parent/login`, `/student/login`, `/teacher/login`.
5. For a **verified custom portal domain**, repeat steps 1–4 on that hostname separately.

Optionally add a **Domain** property for `mmkerp.com` to see aggregate coverage across `*.mmkerp.com` subdomains (does not replace per-school URL-prefix reports).

## School admin controls

Under **School setup → School profile**, portal SEO settings include:

- Portal introduction text (landing page)
- Optional SEO title and description overrides
- Indexing enabled/disabled
- Canonical URL (must match a verified portal domain or the default `{code}.mmkerp.com` host)

Defaults are derived from the school name and profile when fields are left empty.

## Custom portal domains

Verified portal custom domains are stored in `school_portal_custom_domains` and resolved on the portal app. Domain verification UI/API for portal follows the same operational pattern as admissions (TXT record); contact your MMK operator if custom domains are not yet enabled in admin.

## Not verified by this repository

Search Console verification, sitemap submission, and indexing requests are **manual** operator steps. This codebase does not guarantee indexing or ranking.