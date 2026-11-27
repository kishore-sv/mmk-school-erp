import Link from "next/link"
import { Marquee } from "@/components/ui/marquee"
import { ShowcaseUserCard } from "@/components/marketing/showcase-user-card"
import { buttonVariants } from "@/components/ui/button"
import { showcaseUsers } from "@/data/showcase-users"
import { cn } from "cn"

const rowA = showcaseUsers.slice(0, 4)
const rowB = showcaseUsers.slice(4, 8)

export function ShowcasePageContent() {
  return (
    <div className="flex min-h-[calc(100vh-4rem)] flex-col">
      <header className="border-b border-border bg-background">
        <div className="mx-auto flex max-w-6xl flex-col items-center px-4 py-16 text-center sm:px-6 md:py-24">
          <p className="text-sm font-medium text-muted-foreground">Resources / Showcase</p>
          <h1 className="mt-3 max-w-3xl text-3xl font-semibold tracking-tight text-balance md:text-5xl">
            Schools running day-to-day work on MMK
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-7 text-muted-foreground">
            Placeholder profiles below stand in for real customers until verified school stories are published. Roles
            reflect how teams use the product today.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link className={buttonVariants()} href="/book-demo">
              Book a Demo
            </Link>
            <Link className={buttonVariants({ variant: "outline" })} href="/changelog">
              See changelog
            </Link>
          </div>
        </div>
      </header>

      <section className="relative flex flex-1 flex-col justify-center gap-8 overflow-hidden border-b border-border bg-muted/30 py-16 md:py-24">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 top-0 h-24 bg-linear-to-b from-background to-transparent"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-linear-to-t from-background to-transparent"
        />
        <Marquee pauseOnHover className="[--duration:55s] [--gap:1.25rem]">
          {rowA.map((user) => (
            <ShowcaseUserCard key={user.id} user={user} />
          ))}
        </Marquee>
        <Marquee reverse pauseOnHover className="[--duration:48s] [--gap:1.25rem]">
          {rowB.map((user) => (
            <ShowcaseUserCard key={user.id} user={user} />
          ))}
        </Marquee>
        <Marquee pauseOnHover className="[--duration:62s] [--gap:1.25rem]">
          {[...rowB, ...rowA].map((user) => (
            <ShowcaseUserCard key={`mix-${user.id}`} user={user} />
          ))}
        </Marquee>
      </section>

      <footer className="bg-background py-14">
        <div className="mx-auto flex max-w-6xl flex-col items-center gap-4 px-4 text-center sm:px-6">
          <h2 className="text-xl font-semibold">Ready to add your school?</h2>
          <p className="max-w-lg text-sm leading-6 text-muted-foreground">
            Contact us for a demo tailored to your student strength and the modules you need.
          </p>
          <Link className={cn(buttonVariants(), "mt-2")} href="/contact">
            Contact Us
          </Link>
        </div>
      </footer>
    </div>
  )
}