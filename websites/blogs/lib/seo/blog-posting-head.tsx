import { blogPostingJsonLd, JsonLd } from "@/lib/seo/schema"
import { siteConfig } from "@/lib/site"
import { source } from "@/lib/source"

export async function BlogPostingHead({ slug }: { slug: string }) {
  const page = source.getPage([slug])
  if (!page) return null

  const published = page.data.date ?? page.data.lastModified
  if (!published) return null

  const modified = page.data.lastModified ?? published
  const author = page.data.author ?? siteConfig.organizationName

  return (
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
  )
}