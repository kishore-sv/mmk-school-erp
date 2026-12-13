import type { Metadata } from "next"
import { Geist_Mono, Inter } from "next/font/google"
import Script from "next/script"
import { webAppPageMetadata } from "@mmk/web-pwa/web-app-metadata"

import { Toaster } from "@/components/ui/sonner"
import { TooltipProvider } from "@/components/ui/tooltip"
import { cn } from "@/lib/utils"

import "./globals.css"

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" })

const fontMono = Geist_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
})

export const metadata: Metadata = {
  title: "Platform Admin",
  description: "MMK School ERP platform administration.",
  ...webAppPageMetadata("Platform"),
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html
      lang="en"
      className={cn("antialiased", fontMono.variable, "font-sans", inter.variable)}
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
