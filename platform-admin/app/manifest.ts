import { createWebAppManifest } from "@/lib/pwa"

export default function manifest() {
  return createWebAppManifest({
    name: "MMK Platform Admin",
    shortName: "Platform",
    description: "MMK School ERP platform administration.",
  })
}