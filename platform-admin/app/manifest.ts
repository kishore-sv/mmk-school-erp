import { createWebAppManifest } from "@mmk/web-pwa/create-web-app-manifest"

export default function manifest() {
  return createWebAppManifest({
    name: "MMK Platform Admin",
    shortName: "Platform",
    description: "MMK School ERP platform administration.",
  })
}