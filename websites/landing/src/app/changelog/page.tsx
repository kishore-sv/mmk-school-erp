import { ChangelogLayout } from "@/components/marketing/changelog-layout"
import { createMetadata } from "@/lib/seo/create-metadata"

export const metadata = createMetadata({
  title: "Changelog | MMK School ERP",
  description:
    "Product and marketing site updates for MMK School ERP: features, improvements, and release notes for schools evaluating school management software.",
  path: "/changelog",
})

export default function Page() {
  return <ChangelogLayout />
}