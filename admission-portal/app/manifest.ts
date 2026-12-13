import { createWebAppManifest } from "@/lib/pwa"

export default function manifest() {
  return createWebAppManifest({
    name: "MMK Admissions",
    shortName: "Admissions",
    description: "Public admissions website and applicant portal for MMK School ERP.",
  })
}