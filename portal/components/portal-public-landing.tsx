import Link from "next/link"

import type { PublicPortalSiteResponse } from "@/lib/portal-public-types"
import { loginForRole } from "@/lib/navigation"

type Props = {
  site: PublicPortalSiteResponse
}

export function PortalPublicLanding({ site }: Props) {
  const { school } = site
  const intro =
    site.portalIntro?.trim() ||
    school.description?.trim() ||
    "Sign in to the parent, student, or teacher portal for your school. Each role uses a separate secure entry point."

  return (
    <article className="flex flex-col gap-8">
      <header className="flex flex-col gap-4">
        <div className="flex items-center gap-3">
          {school.logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={school.logoUrl}
              alt=""
              className="size-14 rounded-lg border bg-background object-contain"
            />
          ) : null}
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">{school.name}</h1>
            {school.address ? <p className="text-muted-foreground text-sm">{school.address}</p> : null}
          </div>
        </div>
        <p className="text-muted-foreground text-base leading-relaxed">{intro}</p>
      </header>

      {(school.email || school.phone || school.website) && (
        <section className="text-sm">
          <h2 className="mb-2 font-medium">School contact</h2>
          <ul className="text-muted-foreground flex flex-col gap-1">
            {school.email ? (
              <li>
                Email:{" "}
                <a className="text-foreground underline-offset-4 hover:underline" href={`mailto:${school.email}`}>
                  {school.email}
                </a>
              </li>
            ) : null}
            {school.phone ? <li>Phone: {school.phone}</li> : null}
            {school.website ? (
              <li>
                Website:{" "}
                <a
                  className="text-foreground underline-offset-4 hover:underline"
                  href={school.website}
                  rel="noopener noreferrer"
                  target="_blank"
                >
                  {school.website.replace(/^https?:\/\//, "")}
                </a>
              </li>
            ) : null}
          </ul>
        </section>
      )}

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-medium">Portal sign-in</h2>
        <p className="text-muted-foreground text-sm">
          Choose your role to open the official {school.name} portal. Powered by MMK School ERP.
        </p>
        <div className="flex flex-col gap-3">
          {(
            [
              { role: "parent" as const, label: "Parent login" },
              { role: "student" as const, label: "Student login" },
              { role: "teacher" as const, label: "Teacher login" },
            ] as const
          ).map((entry) => (
            <Link
              key={entry.role}
              href={loginForRole(entry.role)}
              className="flex h-14 items-center justify-center rounded-lg border bg-background text-base font-medium transition-colors hover:bg-muted"
            >
              {entry.label}
            </Link>
          ))}
          <p className="text-muted-foreground text-center text-sm">
            Use the links above for parent, student, and teacher sign-in.
          </p>
        </div>
      </section>

      <footer className="text-muted-foreground border-t pt-4 text-xs">
        MMK School ERP · Official school portal hosting for {school.name}
      </footer>
    </article>
  )
}