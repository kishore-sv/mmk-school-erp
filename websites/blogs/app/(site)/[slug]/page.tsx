import { Feedback } from "@/components/feedback/client"
import { getMDXComponents } from "@/components/mdx"
import { onPageFeedbackAction } from "@/lib/actions/feedback"
import { createMetadata } from "@/lib/seo/create-metadata"
import { blogPostingJsonLd, JsonLd } from "@/lib/seo/schema"
import { siteConfig } from "@/lib/site"
import { source } from "@/lib/source"
import { InlineTOC } from "fumadocs-ui/components/inline-toc"
import {
  DocsBody,
  DocsDescription,
  DocsTitle,
} from "fumadocs-ui/page"
import { createRelativeLink } from "fumadocs-ui/mdx"
import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { ArrowLeftIcon } from "lucide-react"

export default async function BlogPostPage(props: PageProps<"/[slug]">) {
  const { slug } = await props.params
  const page = source.getPage([slug])
  if (!page) notFound()

  const MDX = page.data.body
  const published = page.data.date ?? page.data.lastModified
  const modified = page.data.lastModified ?? published
  const author = page.data.author ?? siteConfig.organizationName

  return (
    <>
      {published ? (
        <JsonLd
          data={blogPostingJsonLd({
            headline: page.data.title,
            description: page.data.description ?? siteConfig.description,
            path: page.url,
            datePublished: published,
            dateModified: modified,
            author,
          })}
        />
      ) : null}
    <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8 sm:px-6 sm:py-12">
      <Link
        className="text-sm group text-muted-foreground flex items-center transition-colors hover:text-foreground"
        href="/"
      >
        <ArrowLeftIcon className="size-4 mr-1 group-hover:text-primary group-hover:-translate-x-1 transition-transform" /> All posts
      </Link>
      <article className="prose pt-6">
        <div className="my-4">
        {page.data.toc.length > 0 ? <InlineTOC items={page.data.toc} /> : null}
        </div>
        <DocsTitle>{page.data.title}</DocsTitle>
        {published ? (
          <p className="mb-2 text-sm text-fd-muted-foreground not-prose">
            <time dateTime={published.toISOString()}>
              {new Intl.DateTimeFormat("en-IN", {
                day: "numeric",
                month: "long",
                year: "numeric",
                timeZone: "Asia/Kolkata",
              }).format(published)}
            </time>
            {page.data.author ? ` · ${page.data.author}` : null}
          </p>
        ) : null}
        <DocsDescription>{page.data.description}</DocsDescription>
        <DocsBody>
          <MDX
            components={getMDXComponents({
              a: createRelativeLink(source, page),
            })}
          />
        </DocsBody>
      </article>
      <Feedback onSendAction={onPageFeedbackAction} />
    </main>
    </>
  )
}

export function generateStaticParams() {
  return source.getPages().map((page) => ({
    slug: page.slugs[0],
  }))
}

export async function generateMetadata(
  props: PageProps<"/[slug]">,
): Promise<Metadata> {
  const { slug } = await props.params
  const page = source.getPage([slug])
  if (!page) notFound()

  const published = page.data.date ?? page.data.lastModified
  const modified = page.data.lastModified ?? published
  const author = page.data.author ?? siteConfig.organizationName

  return createMetadata({
    title: page.data.title,
    description: page.data.description ?? siteConfig.description,
    path: page.url,
    ...(published
      ? {
          article: {
            publishedTime: published,
            modifiedTime: modified,
            authors: [author],
          },
        }
      : {}),
  })
}