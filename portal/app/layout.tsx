import type { Metadata } from "next"
import { Geist_Mono, Inter } from "next/font/google"
import { headers } from "next/headers"
import Script from "next/script"
import { webAppPageMetadata } from "@/lib/pwa"

import { Toaster } from "@/components/ui/sonner"
import { TooltipProvider } from "@/components/ui/tooltip"
import { tryGetPublicPortalSite } from "@/lib/portal-public-data"
import { activeSchoolFromHost } from "@/lib/tenant-context"
import { portalMetadataForPage } from "@/lib/seo/portal-metadata"
import { cn } from "@/lib/utils"

import "./globals.css"

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" })

const fontMono = Geist_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
})

export async function generateMetadata(): Promise<Metadata> {
  const host = (await headers()).get("host") ?? ""
  const site = await tryGetPublicPortalSite()
  if (site) {
    return {
      ...portalMetadataForPage(site, "home", "/"),
      ...webAppPageMetadata(site.school.name),
    }
  }
  const school = await activeSchoolFromHost(host)
  if (!school) {
    return {
      title: "Portal",
      description: "MMK teacher, student, and parent portal shell.",
      ...webAppPageMetadata("Portal"),
    }
  }
  return {
    title: `${school.name} Portal`,
    description: `Portal for ${school.name}.`,
    ...webAppPageMetadata("Portal"),
    ...(school.logoUrl ? { icons: { icon: school.logoUrl } } : {}),
  }
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html
      lang="en"
      className={cn(
        "antialiased",
        fontMono.variable,
        "font-sans",
        inter.variable,
      )}
      style={{ colorScheme: "light" }}
    >
      <head>
      <meta name="google-site-verification" content="xI-_akl5GeJC0-zvpRordgLOQBWPB6nC5w8a-t0fSzs" />
      </head>
      <body>
        <TooltipProvider>
          {children}
          <Toaster />
          <Script id="mmk-pwa-register" strategy="afterInteractive">
            {`if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js",{scope:"/"})`}
          </Script>
        </TooltipProvider>
      </body>
    </html>
  )
}
