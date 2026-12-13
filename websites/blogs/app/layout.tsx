import type { Metadata } from "next"
import { Geist, Geist_Mono } from "next/font/google"
import { RootProvider } from "fumadocs-ui/provider/next"
import { rootLayoutMetadata } from "@/lib/seo/create-metadata"
import { blogGraphJsonLd, JsonLd } from "@/lib/seo/schema"
import { cn } from "@/lib/utils"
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

export default function RootLayout({ children, structuredData }: LayoutProps<"/">) {
  return (
    <html
      lang="en-IN"
      suppressHydrationWarning
      className={cn("h-full antialiased", geistSans.variable, geistMono.variable)}
      style={{ colorScheme: "light" }}
    >
      <head>
        <meta name="google-site-verification" content="PDY4TJAlgVB6sFspWCp3wrB6MK474PSOvvnznHg7hoc" />
        <JsonLd data={blogGraphJsonLd()} />
        {structuredData}
      </head>
      <body className="flex min-h-full flex-col bg-background font-sans text-foreground">
        <RootProvider>{children}</RootProvider>
        <Script id="mmk-pwa-register" strategy="afterInteractive">
          {`if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js",{scope:"/"})`}
        </Script>
      </body>
    </html>
  )
}