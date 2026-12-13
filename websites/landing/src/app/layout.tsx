import type { Metadata } from "next"
import { Geist, Geist_Mono } from "next/font/google"
import { SiteFooter } from "@/components/layout/site-footer"
import { SiteHeader } from "@/components/layout/site-header"
import { rootLayoutMetadata } from "@/lib/seo/create-metadata"
import { globalSiteGraphJsonLd, JsonLd } from "@/lib/seo/schema"
import { Toaster } from "@/components/ui/sonner"
import Script from "next/script"
import "./globals.css"

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
})

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
})

export const metadata: Metadata = rootLayoutMetadata()

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en-IN"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
      style={{ colorScheme: "light" }}
    >
      <head>
        <meta name="google-site-verification" content="PDY4TJAlgVB6sFspWCp3wrB6MK474PSOvvnznHg7hoc" />
        <JsonLd data={globalSiteGraphJsonLd()} />
      </head>
      <body className="flex min-h-full flex-col bg-background font-sans text-foreground">
        <SiteHeader />
        <main className="flex-1">{children}</main>
        <SiteFooter />
        <Toaster />
        <Script id="mmk-pwa-register" strategy="afterInteractive">
          {`if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js",{scope:"/"})`}
        </Script>
      </body>
    </html>
  )
}
