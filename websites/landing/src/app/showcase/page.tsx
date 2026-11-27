import { ShowcasePageContent } from "@/components/marketing/showcase-page"
import { createMetadata } from "@/lib/seo/create-metadata"

export const metadata = createMetadata({
  title: "School Showcase | MMK School ERP",
  description:
    "Explore how school administrators, teachers, and families use MMK School ERP. Placeholder showcase schools until verified customer stories are published.",
  path: "/showcase",
})

export default function Page() {
  return <ShowcasePageContent />
}