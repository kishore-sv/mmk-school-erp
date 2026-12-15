import { AdmissionsPage } from "@/features/public-site/pages/admissions-page"
import { loadStandardPublicSitePage } from "@/lib/load-public-site"
import { publicSiteMetadata } from "@/lib/public-site-metadata"

export async function generateMetadata() {
  return publicSiteMetadata("admissions", "Admissions")
}

export default async function AdmissionsRoute() {
  const data = await loadStandardPublicSitePage("admissions")
  return <AdmissionsPage website={data.standard} context={data.context} />
}