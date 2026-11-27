import type { Metadata } from "next"
import { PostList } from "@/components/blog/post-list"
import { createMetadata } from "@/lib/seo/create-metadata"
import { siteConfig } from "@/lib/site"

export const metadata: Metadata = {
  ...createMetadata({
    title: siteConfig.name,
    description: siteConfig.description,
    path: "/",
  }),
  openGraph: {
    ...createMetadata({
      title: siteConfig.name,
      description: siteConfig.description,
      path: "/",
    }).openGraph,
    type: "website",
  },
}

export default function BlogHomePage() {
  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-10 sm:px-6 sm:py-14">
      <header className="mb-10 border-b border-border pb-8">
        <p className="text-sm font-medium text-primary">MMK School ERP</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
          Notes for school teams in India
        </h1>
        <p className="mt-4 max-w-2xl text-base leading-7 text-muted-foreground">
          {siteConfig.description} When you are ready to see the product, visit{" "}
          <a className="font-medium text-foreground hover:underline" href={siteConfig.mainSiteUrl}>
            {siteConfig.mainSiteLabel}
          </a>
          .
        </p>
      </header>
      <PostList />
    </main>
  )
}