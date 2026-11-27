import { Feed } from "feed"
import { siteConfig } from "@/lib/site"
import { source } from "@/lib/source"
import { absoluteUrl } from "@/lib/seo/site-url"

export function getRSS() {
  const feed = new Feed({
    title: siteConfig.rss.title,
    id: siteConfig.url,
    link: siteConfig.url,
    language: "en",
    description: siteConfig.description,
    image: absoluteUrl(siteConfig.logo.appIcon),
    favicon: absoluteUrl(siteConfig.logo.appIcon),
    copyright: copyrightLine(2025),
    feedLinks: {
      rss2: absoluteUrl(siteConfig.rss.path),
    },
  })

  for (const page of source.getPages()) {
    const published = page.data.date ?? page.data.lastModified
    if (!published) continue
    feed.addItem({
      id: page.url,
      title: page.data.title,
      description: page.data.description,
      link: absoluteUrl(page.url),
      date: published instanceof Date ? published : new Date(published),
      author: [
        {
          name: page.data.author ?? siteConfig.organizationName,
        },
      ],
    })
  }

  return feed.rss2()
}

function copyrightLine(year: number) {
  return `All rights reserved ${year}, ${siteConfig.organizationName}`
}