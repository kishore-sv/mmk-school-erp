import { createWebAppManifest } from "@mmk/web-pwa/create-web-app-manifest"

export default function manifest() {
  return createWebAppManifest({
    name: "MMK School Portal",
    shortName: "Portal",
    description: "Teacher, student, and parent portal for MMK School ERP.",
  })
}