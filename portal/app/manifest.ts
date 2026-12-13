import { createWebAppManifest } from "@/lib/pwa"

export default function manifest() {
  return createWebAppManifest({
    name: "MMK School Portal",
    shortName: "Portal",
    description: "Teacher, student, and parent portal for MMK School ERP.",
  })
}