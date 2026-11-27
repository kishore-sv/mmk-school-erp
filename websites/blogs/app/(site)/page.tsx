import type { Metadata } from "next"
import { PostList } from "@/components/blog/post-list"
import { createMetadata } from "@/lib/seo/create-metadata"
import { siteConfig } from "@/lib/site"
import { ExternalLinkIcon } from "lucide-react"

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
      <header className="mb-10 border-b border-dashed border-border pb-8">
        <p className="text-sm font-medium text-primary">MMK School ERP</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
          Notes for school teams in India
        </h1>
        <p className="mt-4 max-w-2xl text-base leading-7 text-muted-foreground">
          {siteConfig.description}
        </p>
        <div className="mt-4 flex items-center gap-3">
          <a className="font-medium text-foreground hover:underline flex items-center gap-1 hover:text-primary transition-colors" href={siteConfig.mainSiteUrl} target="_blank" rel="noreferrer">
              {siteConfig.mainSiteLabel} <ExternalLinkIcon className="size-4" />
            </a>
            <a className="font-medium text-foreground hover:underline flex items-center gap-1 hover:text-primary transition-colors" href={siteConfig.youtubechannelUrl} target="_blank" rel="noreferrer">
             YouTube <ExternalLinkIcon className="size-4" />
          </a>
        </div>
      </header>
      <PostList />
    </main>
  )
}