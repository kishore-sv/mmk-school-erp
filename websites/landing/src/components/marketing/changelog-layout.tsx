import Link from "next/link"
import { ArrowRightIcon, CalendarIcon } from "lucide-react"
import { buttonVariants } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import {
  changelogEntries,
  formatChangelogDay,
  groupChangelogByMonth,
  groupChangelogByYear,
} from "@/data/changelog"
import { cn } from "cn"

function ChangelogPreview({ title }: { title: string }) {
  return (
    <div
      aria-hidden
      className="flex aspect-video w-full items-end rounded-lg border border-border bg-linear-to-br from-muted via-background to-muted p-6"
    >
      <p className="max-w-md text-lg font-semibold tracking-tight text-foreground/80">{title}</p>
    </div>
  )
}

export function ChangelogLayout() {
  const monthGroups = groupChangelogByMonth(changelogEntries)
  const yearGroups = groupChangelogByYear(monthGroups)
  const sidebarItems = changelogEntries.map((entry) => ({
    id: entry.id,
    title: entry.title,
    year: new Date(`${entry.date}T12:00:00`).getFullYear(),
  }))

  return (
    <div className="mx-auto w-full max-w-6xl px-4 pb-20 pt-10 sm:px-6 lg:pt-14">
      <div className="mb-10 max-w-2xl">
        <h1 className="text-3xl font-semibold tracking-tight md:text-4xl">Changelog</h1>
        <p className="mt-3 text-sm leading-7 text-muted-foreground md:text-base">
          Updates to the MMK School ERP marketing site and product areas described on this website. Larger ERP releases
          will be listed here as they ship.
        </p>
      </div>

      <div className="grid gap-10 lg:grid-cols-[minmax(0,13rem)_minmax(0,1fr)_minmax(0,16rem)] lg:gap-8 xl:grid-cols-[minmax(0,15rem)_minmax(0,1fr)_minmax(0,18rem)]">
        <aside className="hidden lg:block">
          <div className="sticky top-24 flex max-h-[calc(100vh-7rem)] flex-col gap-4 overflow-y-auto pr-2">
            {yearGroups.map(({ year }) => (
              <details key={year} open className="group">
                <summary className="flex cursor-pointer list-none items-center gap-2 text-sm font-medium [&::-webkit-details-marker]:hidden">
                  <CalendarIcon className="size-4 text-muted-foreground" />
                  {year}
                  <span className="ml-auto text-xs font-normal text-muted-foreground">▾</span>
                </summary>
                <ul className="mt-2 flex flex-col gap-0.5 border-l border-border pl-3">
                  {sidebarItems
                    .filter((item) => item.year === year)
                    .map((item) => (
                      <li key={item.id}>
                        <a
                          className="block rounded-md px-2 py-1.5 text-xs leading-snug text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                          href={`#${item.id}`}
                        >
                          {item.title}
                        </a>
                      </li>
                    ))}
                </ul>
              </details>
            ))}
          </div>
        </aside>

        <div className="relative min-w-0">
          <div
            aria-hidden
            className="pointer-events-none absolute bottom-0 left-[4.25rem] top-0 hidden w-px bg-border lg:block"
          />
          <div className="flex flex-col gap-16">
            {monthGroups.map((group) => (
              <section key={group.monthKey}>
                <div className="mb-6 flex flex-wrap items-baseline justify-between gap-2 lg:pl-24">
                  <h2 className="text-xl font-semibold tracking-tight">{group.monthLabel}</h2>
                  <p className="text-sm text-muted-foreground">
                    {group.entries.length} {group.entries.length === 1 ? "update" : "updates"}
                  </p>
                </div>
                <ul className="flex flex-col gap-12">
                  {group.entries.map((entry) => (
                    <li
                      key={entry.id}
                      id={entry.id}
                      className="scroll-mt-28 lg:grid lg:grid-cols-[4.5rem_minmax(0,1fr)] lg:gap-8"
                    >
                      <time
                        className="mb-3 block text-xs text-muted-foreground lg:mb-0 lg:pt-2 lg:text-right lg:text-sm"
                        dateTime={entry.date}
                      >
                        {formatChangelogDay(entry.date)}
                      </time>
                      <article className="overflow-hidden rounded-xl border border-border bg-card shadow-sm">
                        <div className="p-2">
                          <ChangelogPreview title={entry.title} />
                        </div>
                        <div className="flex flex-col gap-3 p-5 pt-2 md:p-6">
                          <h3 className="text-lg font-semibold tracking-tight">{entry.title}</h3>
                          <p className="text-sm leading-7 text-muted-foreground">{entry.description}</p>
                          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                            <Badge variant="secondary">{entry.tag}</Badge>
                            {entry.href ? (
                              <Link
                                className="inline-flex items-center gap-1 text-sm font-medium hover:underline"
                                href={entry.href}
                                {...(entry.href.startsWith("http") ? { rel: "noreferrer", target: "_blank" } : {})}
                              >
                                {entry.hrefLabel ?? "Learn more"}
                                <ArrowRightIcon className="size-4" />
                              </Link>
                            ) : null}
                          </div>
                        </div>
                      </article>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        </div>

        <aside className="hidden lg:block">
          <div className="sticky top-24 overflow-hidden rounded-xl border border-border bg-card shadow-sm">
            <div className="aspect-4/3 w-full border-b border-border bg-linear-to-br from-primary/10 via-muted to-background" aria-hidden />
            <div className="flex flex-col gap-4 p-5">
              <h2 className="text-base font-semibold leading-snug">See MMK School ERP with your workflows</h2>
              <p className="text-sm leading-6 text-muted-foreground">
                Book a guided walkthrough for your school team. We cover modules, portals, and pricing enquiries.
              </p>
              <Link className={cn(buttonVariants(), "w-full justify-center")} href="/book-demo">
                Book a Demo
              </Link>
              <Link className={cn(buttonVariants({ variant: "outline" }), "w-full justify-center")} href="/contact">
                Contact sales
              </Link>
            </div>
          </div>
        </aside>
      </div>
    </div>
  )
}