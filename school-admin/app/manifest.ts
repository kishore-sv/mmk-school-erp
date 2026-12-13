import { createWebAppManifest } from "@mmk/web-pwa/create-web-app-manifest"

export default function manifest() {
  return createWebAppManifest({
    name: "MMK School Admin",
    shortName: "School Admin",
    description: "School administration portal for MMK School ERP.",
  })
}