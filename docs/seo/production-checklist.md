# Production SEO checklist - MMK landing

## Domain and TLS

- [ ] `https://www.mmkerp.com` is the primary custom domain on the landing deployment
- [ ] `NEXT_PUBLIC_SITE_URL=https://www.mmkerp.com` set in production
- [ ] Apex `mmkerp.com` redirects to `www`
- [ ] Legacy `mmkerp.tech` / `www.mmkerp.tech` redirect to `www.mmkerp.com` (DNS + middleware or CDN)
- [ ] Valid TLS certificate on `www.mmkerp.com`

## Crawling

- [ ] `https://www.mmkerp.com/robots.txt` allows public pages in production
- [ ] `https://www.mmkerp.com/sitemap.xml` returns valid XML with `www` URLs only
- [ ] Preview/staging uses `ALLOW_INDEXING=false` or non-production `VERCEL_ENV`

## Metadata spot-check (view source)

- [ ] `/` - title, description, canonical, `og:url`, Twitter card
- [ ] `/modules`, `/pricing`, `/contact`, `/faq` - unique titles/descriptions
- [ ] No `localhost` or `mmkerp.tech` in canonical or Open Graph URLs

## Structured data

- [ ] Organization, WebSite, SoftwareApplication JSON-LD on homepage (no errors in [Rich Results Test](https://search.google.com/test/rich-results))
- [ ] FAQ rich result test only on pages with visible FAQs

## Search Console

- [ ] Domain property verified (DNS TXT)
- [ ] Sitemap submitted
- [ ] Key URLs inspected

## Automated checks (local / CI)

From `websites/landing`:

```bash
bun test
bun run typecheck
bun run lint
bun run build
```

## Related operational domains (not this deploy)

- School portals: `{school}.mmkerp.com`, school admin: `{school}.admin.mmkerp.com` - see `docs/school-admin/tenant-domains.md`
- Blog: `blogs.mmkerp.com`
- Admissions demo: `demo.admissions.mmkerp.com`
- Transactional email from `@mmkerp.com` (SPF/DKIM on `mmkerp.com`)

Plan separate Search Console properties or sitemaps if those surfaces are indexable products.