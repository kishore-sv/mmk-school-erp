import { HomeLayout } from "fumadocs-ui/layouts/home"
import { SiteFooter } from "@/components/blog/site-footer"
import { baseOptions } from "@/lib/layout.shared"

export default function SiteLayout({ children }: LayoutProps<"/">) {
  return (
    <HomeLayout {...baseOptions()}>
      <span className="flex flex-1 flex-col">{children}</span>
      <SiteFooter />
    </HomeLayout>
  )
}