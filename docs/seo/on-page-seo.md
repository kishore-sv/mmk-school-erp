# On-page SEO — MMK landing site

## Primary keyword focus

**School ERP Software** — supported by natural use of related terms in existing page copy and metadata (not keyword stuffing).

Secondary terms used in titles/descriptions where accurate: school management software, school management system, school administration software, school ERP in India, online school management.

## Page-level metadata (indexable routes)

| Route | SEO title (metadata) |
| --- | --- |
| `/` | MMK School ERP \| School Management Software for Indian Schools |
| `/modules` | School Management System Modules \| MMK School ERP |
| `/pricing` | School ERP Pricing \| MMK School |
| `/about` | About MMK School \| School ERP Software |
| `/contact` | Contact MMK School \| School ERP Enquiries |
| `/faq` | School ERP FAQs \| MMK School |
| `/modules/[slug]`, `/features/[slug]`, etc. | From catalog `title` + `definition` |

There is no `/features` index route; features are linked from modules/home and indexed at `/features/[slug]`.

## Content principles (existing UI preserved)

- Headlines and body copy on pages were **not** redesigned in the domain migration milestone.
- Claims must match implemented modules (see `src/data/modules.ts`, `src/data/features.ts`).
- Pricing remains enquiry-based; no published per-student rupee amounts.
- FAQ and homepage FAQ schema match visible Q&A in `src/data/faqs.ts`.

## Internal linking

Header (`src/config/navigation.ts`), footer (`src/config/footer.ts`), and homepage components already link to modules, platform, pricing, contact, and FAQ. No structural nav changes were required for crawl paths.

## Images

- Brand assets under `public/logo/` and `app/icon.png`
- Default OG image: dynamic `opengraph-image.tsx`
- Module/feature illustrations: add descriptive `alt` when editing those components; decorative patterns may use empty alt.

## Blog

Articles are hosted at `https://blogs.mmkerp.com` (separate app). The landing sitemap does not include blog URLs.