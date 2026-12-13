import { integrations } from "@/data/integrations"
import { modules } from "@/data/modules"
import { siteConfig } from "@/config/site"

export type NavLink = { label: string; href: string; description?: string; external?: boolean }

export type NavItem =
  | { label: string; href: string }
  | { label: string; href: string; children: NavLink[] }

const resourceLinks: NavLink[] = [
  {
    label: "Blog",
    href: siteConfig.blogUrl,
    description: "Articles on school administration and product updates.",
    external: true,
  },
  {
    label: "Showcase",
    href: "/showcase",
    description: "Schools and roles using MMK School ERP.",
  },
  {
    label: "Changelog",
    href: "/changelog",
    description: "Product updates and improvements.",
  },
  {
    label: "Product brochure",
    href: "/brochure",
    description: "Download the MMK School ERP brochure (PDF).",
  },
]

export const mainNavigation: NavItem[] = [
  { label: "Home", href: "/" },
  {
    label: "Modules / Services",
    href: "/modules",
    children: modules.map((module) => ({
      label: module.title,
      href: `/modules/${module.slug}`,
      description: module.definition,
    })),
  },
  {
    label: "Integrations",
    href: "/integrations",
    children: integrations.map((item) => ({
      label: item.title,
      href: `/integrations/${item.slug}`,
      description: item.definition,
    })),
  },
  { label: "Admissions Website", href: "/admissions-website" },
  { label: "Mobile App", href: "/mobile-app" },
  { label: "Pricing", href: "/pricing" },
  {
    label: "Resources",
    href: "/resources",
    children: resourceLinks,
  },
  { label: "Contact Us", href: "/contact" },
]

export function isMenu(item: NavItem): item is Extract<NavItem, { children: NavLink[] }> {
  return "children" in item
}