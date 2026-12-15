import { AcademicsPage } from "@/features/public-site/pages/academics-page"
import { loadStandardPublicSitePage } from "@/lib/load-public-site"
import { publicSiteMetadata } from "@/lib/public-site-metadata"

export async function generateMetadata() {
  return publicSiteMetadata("academics", "Academics")
}

export default async function AcademicsRoute() {
  const data = await loadStandardPublicSitePage("academics")
  return <AcademicsPage website={data.standard} />
}