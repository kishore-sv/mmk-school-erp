import { GalleryPage } from "@/features/public-site/pages/gallery-page"
import { loadStandardPublicSitePage } from "@/lib/load-public-site"
import { publicSiteMetadata } from "@/lib/public-site-metadata"

export async function generateMetadata() {
  return publicSiteMetadata("gallery", "Gallery")
}

export default async function GalleryRoute() {
  const data = await loadStandardPublicSitePage("gallery")
  return <GalleryPage website={data.standard} />
}