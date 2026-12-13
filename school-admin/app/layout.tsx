import type { Metadata } from "next"
import { Geist_Mono, Inter } from "next/font/google"
import { headers } from "next/headers"
import Script from "next/script"
import { webAppPageMetadata } from "@mmk/web-pwa/web-app-metadata"

import { Toaster } from "@/components/ui/sonner"
import { TooltipProvider } from "@/components/ui/tooltip"
import { activeSchoolFromHost } from "@/lib/tenant-context"
import { cn } from "@/lib/utils"

import "./globals.css"

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" })

const fontMono = Geist_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
})

export async function generateMetadata(): Promise<Metadata> {
  const host = (await headers()).get("host") ?? ""
  const school = await activeSchoolFromHost(host)
  if (!school) {
    return {
      title: "School Admin",
      description: "MMK School Admin application shell.",
      ...webAppPageMetadata("School Admin"),
    }
  }
  return {
    title: `${school.name} Admin`,
    description: `School administration for ${school.name}.`,
    ...webAppPageMetadata("School Admin"),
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
