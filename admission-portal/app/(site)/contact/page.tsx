import { ContactPage } from "@/features/public-site/pages/contact-page"
import { loadStandardPublicSitePage } from "@/lib/load-public-site"
import { publicSiteMetadata } from "@/lib/public-site-metadata"

export async function generateMetadata() {
  return publicSiteMetadata("contact", "Contact Us")
}

export default async function ContactRoute() {
  const data = await loadStandardPublicSitePage("contact")
  return <ContactPage school={data.school} website={data.standard} />
}