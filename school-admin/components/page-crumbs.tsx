"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import {
  Fragment,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  createContext,
  useContext,
} from "react"

import {
  Breadcrumb,
  BreadcrumbEllipsis,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb"
import { useIsMobile } from "@/hooks/use-mobile"
import { crumbsForPath, type Crumb } from "@/lib/page-titles"

type CrumbListItem = Crumb | { kind: "ellipsis" }

function crumbsForMobileHeader(crumbs: Crumb[], isMobile: boolean): CrumbListItem[] {
  if (!isMobile || crumbs.length <= 2) {
    return crumbs
  }
  return [crumbs[0], { kind: "ellipsis" }, crumbs[crumbs.length - 1]]
}

const CrumbsContext = createContext<Crumb[] | null>(null)
const SetCrumbsContext = createContext<(crumbs: Crumb[] | null) => void>(() => {})

export function BreadcrumbProvider({ children }: { children: React.ReactNode }) {
  const [crumbs, setCrumbs] = useState<Crumb[] | null>(null)
  return (
    <SetCrumbsContext.Provider value={setCrumbs}>
      <CrumbsContext.Provider value={crumbs}>{children}</CrumbsContext.Provider>
    </SetCrumbsContext.Provider>
  )
}

export function RegisterCrumbs({ crumbs }: { crumbs: Crumb[] }) {
  const setCrumbs = useContext(SetCrumbsContext)
  const key = crumbs.map((crumb) => `${crumb.label}|${crumb.href ?? ""}`).join(">")
  const crumbsRef = useRef(crumbs)
  crumbsRef.current = crumbs
  useLayoutEffect(() => {
    setCrumbs(crumbsRef.current)
    return () => setCrumbs(null)
  }, [setCrumbs, key])
  return null
}

function CrumbListEntry({
  item,
  isLast,
}: {
  item: CrumbListItem
  isLast: boolean
}) {
  if ("kind" in item && item.kind === "ellipsis") {
    return (
      <BreadcrumbItem>
        <BreadcrumbEllipsis />
      </BreadcrumbItem>
    )
  }

  const crumb = item as Crumb
  return (
    <BreadcrumbItem className="max-w-[45vw] min-w-0 shrink md:max-w-none">
      {isLast || !crumb.href ? (
        isLast ? (
          <BreadcrumbPage className="block truncate">{crumb.label}</BreadcrumbPage>
        ) : (
          <span className="block truncate">{crumb.label}</span>
        )
      ) : (
        <BreadcrumbLink className="block truncate" render={<Link href={crumb.href} />}>
          {crumb.label}
        </BreadcrumbLink>
      )}
    </BreadcrumbItem>
  )
}

export function CrumbTrail({ crumbs }: { crumbs: Crumb[] }) {
  const isMobile = useIsMobile()
  const visibleCrumbs = useMemo(
    () => crumbsForMobileHeader(crumbs, isMobile),
    [crumbs, isMobile],
  )

  if (visibleCrumbs.length === 0) return null
  return (
    <Breadcrumb className="min-w-0">
      <BreadcrumbList className="flex-nowrap gap-1 text-xs md:flex-wrap md:gap-1.5 md:text-sm">
        {visibleCrumbs.map((item, index) => {
          const last = index === visibleCrumbs.length - 1
          const key =
            "kind" in item && item.kind === "ellipsis"
              ? "ellipsis"
              : `${(item as Crumb).label}-${index}`
          return (
            <Fragment key={key}>
              {index > 0 ? <BreadcrumbSeparator className="shrink-0" /> : null}
              <CrumbListEntry item={item} isLast={last} />
            </Fragment>
          )
        })}
      </BreadcrumbList>
    </Breadcrumb>
  )
}

export function HeaderCrumbs() {
  const pathname = usePathname()
  const registered = useContext(CrumbsContext)
  const crumbs = registered ?? crumbsForPath(pathname)
  return <CrumbTrail crumbs={crumbs} />
}