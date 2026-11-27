import Link from "next/link"
import { postsNewestFirst, type BlogPage } from "@/lib/source"

function formatPostDate(page: BlogPage) {
  const d = page.data.date ?? page.data.lastModified
  if (!d) return null
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  }).format(d)
}

export function PostList() {
  const posts = postsNewestFirst()

  return (
    <ul className="divide-y divide-border">
      {posts.map((page) => (
        <li key={page.url} className="py-8 first:pt-0">
          <article className="flex flex-col gap-2">
            {formatPostDate(page) ? (
              <time
                className="text-sm text-muted-foreground"
                dateTime={(page.data.date ?? page.data.lastModified)?.toISOString()}
              >
                {formatPostDate(page)}
              </time>
            ) : null}
            <h2 className="text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
              <Link className="hover:text-primary" href={page.url}>
                {page.data.title}
              </Link>
            </h2>
            {page.data.description ? (
              <p className="max-w-2xl text-base leading-7 text-muted-foreground">
                {page.data.description}
              </p>
            ) : null}
            <div>
              <Link
                className="text-sm font-medium text-primary hover:underline"
                href={page.url}
              >
                Read article
              </Link>
            </div>
          </article>
        </li>
      ))}
    </ul>
  )
}