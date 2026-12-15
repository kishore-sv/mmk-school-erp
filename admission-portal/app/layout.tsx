import type { Metadata } from "next"
import { Geist_Mono, Inter } from "next/font/google"
import { headers } from "next/headers"
import Script from "next/script"
import { webAppPageMetadata } from "@/lib/pwa"

import { Toaster } from "@/components/ui/sonner"
import { activeSchoolFromHost } from "@/lib/tenant-context"
import { cn } from "@/lib/utils"

import "./globals.css"

const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" })

const fontMono = Geist_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
})

export async function generateMetadata(): Promise<Metadata> {
  const host = (await headers()).get("host") ?? ""
  const school = await activeSchoolFromHost(host)
  if (!school) {
    return {
      title: "Admissions",
      description: "MMK public admissions portal shell.",
      ...webAppPageMetadata("Admissions"),
    }
  }
  return {
    title: `${school.name} Admissions`,
    description: `Admissions for ${school.name}.`,
    ...webAppPageMetadata("Admissions"),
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
        {children}
        <Toaster />
        <Script id="mmk-pwa-register" strategy="afterInteractive">
          {`if ("serviceWorker" in navigator) { navigator.serviceWorker.register("/sw.js",{scope:"/"}).catch(function(){}) }`}
        </Script>
      </body>
    </html>
  )
}
