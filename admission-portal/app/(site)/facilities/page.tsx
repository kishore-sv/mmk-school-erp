import { FacilitiesPage } from "@/features/public-site/pages/facilities-page"
import { loadStandardPublicSitePage } from "@/lib/load-public-site"
import { publicSiteMetadata } from "@/lib/public-site-metadata"

export async function generateMetadata() {
  return publicSiteMetadata("facilities", "Facilities")
}

export default async function FacilitiesRoute() {
  const data = await loadStandardPublicSitePage("facilities")
  return <FacilitiesPage website={data.standard} />
}