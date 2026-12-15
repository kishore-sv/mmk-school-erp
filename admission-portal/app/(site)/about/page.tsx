import { AboutPage } from "@/features/public-site/pages/about-page"
import { loadStandardPublicSitePage } from "@/lib/load-public-site"
import { publicSiteMetadata } from "@/lib/public-site-metadata"

export async function generateMetadata() {
  return publicSiteMetadata("about", "About Us")
}

export default async function AboutRoute() {
  const data = await loadStandardPublicSitePage("about")
  return <AboutPage website={data.standard} />
}