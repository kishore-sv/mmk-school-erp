# Google Search Console - MMK landing site

## Prerequisites

- Production site live at `https://www.mmkerp.com`
- `GOOGLE_SITE_VERIFICATION` set in hosting environment (optional HTML tag method)
- DNS access for `mmkerp.com`

## Recommended setup steps

1. Open [Google Search Console](https://search.google.com/search-console).
2. Add **`mmkerp.com`** as a **Domain** property (covers all subdomains and protocols).
3. Verify ownership via **DNS TXT** record at your DNS provider (Google supplies the token).
4. Optionally add a **URL prefix** property for `https://www.mmkerp.com/` if you prefer URL-prefix reports.
5. Confirm preferred domain behavior: all canonicals and redirects should resolve to `https://www.mmkerp.com`.
6. Submit sitemap: `https://www.mmkerp.com/sitemap.xml`
7. Use **URL inspection** on `/`, `/modules`, `/pricing`, `/contact`, `/faq`.
8. Request indexing for key URLs after major launches (no guarantee of immediate indexing).
9. Monitor **Pages**, **Sitemaps**, and **Experience** reports for crawl errors.

## HTML tag verification (alternative)

If using the meta tag method instead of DNS:

1. Copy the verification string from Search Console.
2. Set `GOOGLE_SITE_VERIFICATION=<token>` in the landing deployment environment (not in git).
3. Redeploy and use “Verify” in Search Console.

The tag is omitted when the variable is unset.

## Legacy domain

If `mmkerp.tech` still appears in Search Console:

- After redirects are live, use the **Change of address** tool only if Google documents it for your property type, or rely on 301/308 and canonical signals.
- Monitor coverage for duplicate URLs and fix any remaining `mmkerp.tech` canonicals in the wild.

## Not verified by this repository

Domain verification, sitemap submission, and indexing requests are **manual** operator steps. This codebase does not perform them automatically.