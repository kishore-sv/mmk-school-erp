export type ChangelogEntry = {
  id: string
  title: string
  description: string
  /** ISO date */
  date: string
  tag: "Update" | "Feature" | "Improvement" | "Fix"
  href?: string
  hrefLabel?: string
}

export type ChangelogMonthGroup = {
  monthKey: string
  monthLabel: string
  year: number
  entries: ChangelogEntry[]
}

/** Marketing-facing release notes. Expand as the product ships changes. */
export const changelogEntries: ChangelogEntry[] = [
  {
    id: "product-brochure",
    title: "MMK School ERP brochure (PDF)",
    description:
      "The official product brochure is published on the marketing site with a dedicated page, sitemap entry, and download link for schools evaluating the platform.",
    date: "2026-12-13",
    tag: "Feature",
    href: "/brochure",
    hrefLabel: "View brochure",
  },
  {
    id: "domain-mmkerp-com",
    title: "Public website on www.mmkerp.com",
    description:
      "The marketing site, sitemap, and canonical URLs now use https://www.mmkerp.com. Legacy mmkerp.tech hosts redirect to the new domain where configured.",
    date: "2026-11-26",
    tag: "Update",
    href: "/",
    hrefLabel: "View homepage",
  },
  {
    id: "resources-nav",
    title: "Resources hub in navigation",
    description:
      "Blog, school showcase, and changelog are grouped under Resources so schools can find updates and stories in one place.",
    date: "2026-11-27",
    tag: "Feature",
    href: "/changelog",
    hrefLabel: "View changelog",
  },
  {
    id: "showcase-marquee",
    title: "School showcase page",
    description:
      "A full-page showcase highlights how administrators, teachers, and families interact with MMK School ERP, with a scrolling roster of placeholder schools until verified customers are added.",
    date: "2026-11-27",
    tag: "Feature",
    href: "/showcase",
    hrefLabel: "View showcase",
  },
  {
    id: "seo-sitemap",
    title: "Technical SEO baseline",
    description:
      "XML sitemap, robots.txt, per-page metadata, and JSON-LD structured data support discoverability for school ERP-related searches in India.",
    date: "2026-11-26",
    tag: "Improvement",
    href: "/sitemap.xml",
    hrefLabel: "View sitemap",
  },
  {
    id: "contact-forms",
    title: "Demo and contact enquiries",
    description:
      "Book a demo and contact forms capture school details, module interests, and consent for follow-up by the MMK team.",
    date: "2026-10-15",
    tag: "Update",
    href: "/book-demo",
    hrefLabel: "Book a demo",
  },
]

const monthFormatter = new Intl.DateTimeFormat("en-IN", { month: "long", year: "numeric" })

export function groupChangelogByMonth(entries: ChangelogEntry[]): ChangelogMonthGroup[] {
  const sorted = [...entries].sort((a, b) => b.date.localeCompare(a.date))
  const map = new Map<string, ChangelogMonthGroup>()

  for (const entry of sorted) {
    const d = new Date(`${entry.date}T12:00:00`)
    const monthKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`
    const monthLabel = monthFormatter.format(d)
    const year = d.getFullYear()
    const group = map.get(monthKey) ?? { monthKey, monthLabel, year, entries: [] }
    group.entries.push(entry)
    map.set(monthKey, group)
  }

  return [...map.values()].sort((a, b) => b.monthKey.localeCompare(a.monthKey))
}

export function groupChangelogByYear(monthGroups: ChangelogMonthGroup[]): { year: number; months: ChangelogMonthGroup[] }[] {
  const years = new Map<number, ChangelogMonthGroup[]>()
  for (const month of monthGroups) {
    const list = years.get(month.year) ?? []
    list.push(month)
    years.set(month.year, list)
  }
  return [...years.entries()]
    .sort((a, b) => b[0] - a[0])
    .map(([year, months]) => ({ year, months }))
}

export function formatChangelogDay(date: string): string {
  const d = new Date(`${date}T12:00:00`)
  return new Intl.DateTimeFormat("en-IN", { month: "short", day: "numeric", year: "numeric" }).format(d)
}