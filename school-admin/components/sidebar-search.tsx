"use client"

import {
  createContext,
  useCallback,
  useContext,
  useId,
  useMemo,
  useState,
  type ReactNode,
} from "react"
import { IconSearch } from "@tabler/icons-react"

import {
  SidebarGroup,
  SidebarGroupContent,
  SidebarInput,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar"

export function matchesNavSearch(text: string, query: string): boolean {
  const q = query.trim().toLowerCase()
  if (!q) {
    return true
  }
  return text.toLowerCase().includes(q)
}

type NavSearchContextValue = {
  query: string
  setQuery: (value: string) => void
}

const NavSearchContext = createContext<NavSearchContextValue | null>(null)

export function NavSearchProvider({ children }: { children: ReactNode }) {
  const [query, setQuery] = useState("")
  const value = useMemo(() => ({ query, setQuery }), [query])
  return <NavSearchContext.Provider value={value}>{children}</NavSearchContext.Provider>
}

export function useNavSearch(): NavSearchContextValue {
  const context = useContext(NavSearchContext)
  if (!context) {
    throw new Error("useNavSearch must be used within NavSearchProvider.")
  }
  return context
}

export function SidebarSearch({ placeholder = "Search modules…" }: { placeholder?: string }) {
  const { query, setQuery } = useNavSearch()
  const { state, setOpen } = useSidebar()
  const inputId = useId()

  const focusSearch = useCallback(() => {
    if (state === "collapsed") {
      setOpen(true)
    }
    requestAnimationFrame(() => {
      document.getElementById(inputId)?.focus()
    })
  }, [inputId, setOpen, state])

  return (
  <>
      <SidebarGroup className="py-0 group-data-[collapsible=icon]:hidden">
        <SidebarGroupContent className="relative">
          <label htmlFor={inputId} className="sr-only">
            {placeholder}
          </label>
          <IconSearch className="text-muted-foreground pointer-events-none absolute top-1/2 left-2 size-4 -translate-y-1/2" />
          <SidebarInput
            id={inputId}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={placeholder}
            className="pl-8"
            autoComplete="off"
          />
        </SidebarGroupContent>
      </SidebarGroup>
      <SidebarMenu className="hidden group-data-[collapsible=icon]:flex">
        <SidebarMenuItem>
          <SidebarMenuButton tooltip={placeholder} onClick={focusSearch}>
            <IconSearch />
            <span className="sr-only">{placeholder}</span>
          </SidebarMenuButton>
        </SidebarMenuItem>
      </SidebarMenu>
    </>
  )
}

export function HeaderNavSearch({
  placeholder = "Search…",
  className,
}: {
  placeholder?: string
  className?: string
}) {
  const { query, setQuery } = useNavSearch()
  const inputId = useId()

  return (
    <div className={className ?? "hidden max-w-52 min-w-36 flex-1 md:flex"}>
      <label htmlFor={inputId} className="sr-only">
        {placeholder}
      </label>
      <div className="relative w-full">
        <IconSearch className="text-muted-foreground pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2" />
        <SidebarInput
          id={inputId}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={placeholder}
          className="h-8 pl-8 text-sm"
          autoComplete="off"
        />
      </div>
    </div>
  )
}