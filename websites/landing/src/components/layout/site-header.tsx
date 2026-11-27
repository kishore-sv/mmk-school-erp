"use client"

import Link from "next/link"
import { useState } from "react"
import { MenuIcon } from "lucide-react"
import { MmkLogoStacked} from "@/components/brand/mmk-logo"
import { buttonVariants } from "@/components/ui/button"
import {
  NavigationMenu,
  NavigationMenuContent,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
  NavigationMenuTrigger,
} from "@/components/ui/navigation-menu"
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet"
import { isMenu, mainNavigation, type NavLink } from "@/config/navigation"
import { cn } from "cn"

function DesktopNavLink({ child }: { child: NavLink }) {
  if (child.external) {
    return (
      <NavigationMenuLink href={child.href} rel="noreferrer" target="_blank">
        {child.label}
      </NavigationMenuLink>
    )
  }
  return <NavigationMenuLink href={child.href}>{child.label}</NavigationMenuLink>
}

function MobileNavLink({ child, onNavigate }: { child: NavLink; onNavigate: () => void }) {
  if (child.external) {
    return (
      <a
        className="py-1 text-sm text-muted-foreground"
        href={child.href}
        rel="noreferrer"
        target="_blank"
        onClick={onNavigate}
      >
        {child.label}
      </a>
    )
  }
  return (
    <Link className="py-1 text-sm text-muted-foreground" href={child.href} onClick={onNavigate}>
      {child.label}
    </Link>
  )
}

export function SiteHeader() {
  const [open, setOpen] = useState(false)
  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background">
      <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-3 sm:px-6">
        <Link aria-label="MMK School ERP home" href="/">
          <MmkLogoStacked priority />
        </Link>
        <nav aria-label="Primary" className="ml-auto hidden min-w-0 xl:block">
          <NavigationMenu>
            <NavigationMenuList>
              {mainNavigation.map((item) =>
                isMenu(item) ? (
                  <NavigationMenuItem key={item.label}>
                    <NavigationMenuTrigger>{item.label}</NavigationMenuTrigger>
                    <NavigationMenuContent
                      className={cn(
                        "p-3",
                        item.label === "Resources"
                          ? "w-[min(16rem,calc(100vw-2rem))]"
                          : "w-[min(42rem,calc(100vw-2rem))]"
                      )}
                    >
                      <ul
                        className={cn(
                          "grid gap-1",
                          item.label === "Resources" ? "grid-cols-1" : "sm:grid-cols-2"
                        )}
                      >
                        <li className={item.label === "Resources" ? undefined : "sm:col-span-2"}>
                          <NavigationMenuLink href={item.href}>All {item.label}</NavigationMenuLink>
                        </li>
                        {item.children.map((child) => (
                          <li key={child.href + child.label}>
                            <DesktopNavLink child={child} />
                          </li>
                        ))}
                      </ul>
                    </NavigationMenuContent>
                  </NavigationMenuItem>
                ) : (
                  <NavigationMenuItem key={item.href}>
                    <NavigationMenuLink className="h-9 px-2.5" href={item.href}>
                      {item.label}
                    </NavigationMenuLink>
                  </NavigationMenuItem>
                )
              )}
            </NavigationMenuList>
          </NavigationMenu>
        </nav>
        <Link className={cn(buttonVariants({ size: "sm" }), "ml-auto hidden sm:inline-flex xl:ml-2")} href="/book-demo">
          Book a Demo
        </Link>
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetTrigger
            className={cn(
              buttonVariants({ variant: "outline", size: "icon" }),
              "ml-auto sm:ml-0 xl:hidden"
            )}
            aria-label="Open menu"
          >
            <MenuIcon />
          </SheetTrigger>
          <SheetContent side="right" className="w-[min(100%,22rem)] overflow-y-auto">
            <SheetHeader>
              <SheetTitle>Menu</SheetTitle>
            </SheetHeader>
            <nav aria-label="Mobile" className="flex flex-col gap-2 px-4 pb-8">
              {mainNavigation.map((item) =>
                isMenu(item) ? (
                  <details key={item.label} className="border-b border-border py-2">
                    <summary className="cursor-pointer text-sm font-medium">{item.label}</summary>
                    <div className="mt-2 flex flex-col gap-1 pl-2">
                      <Link className="py-1 text-sm" href={item.href} onClick={() => setOpen(false)}>
                        Overview
                      </Link>
                      {item.children.map((child) => (
                        <MobileNavLink child={child} key={child.href + child.label} onNavigate={() => setOpen(false)} />
                      ))}
                    </div>
                  </details>
                ) : (
                  <Link className="border-b border-border py-2 text-sm font-medium" href={item.href} key={item.href} onClick={() => setOpen(false)}>
                    {item.label}
                  </Link>
                )
              )}
              <Link className={cn(buttonVariants(), "mt-3")} href="/book-demo" onClick={() => setOpen(false)}>
                Book a Demo
              </Link>
            </nav>
          </SheetContent>
        </Sheet>
      </div>
    </header>
  )
}
