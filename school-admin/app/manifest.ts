import { createWebAppManifest } from "@/lib/pwa"

export default function manifest() {
  return createWebAppManifest({
    name: "MMK School Admin",
    shortName: "School Admin",
    description: "School administration portal for MMK School ERP.",
  })
}