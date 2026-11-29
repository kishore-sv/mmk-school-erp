"use client"

import { useMemo, useState } from "react"
import { IconChevronDown, IconChevronRight } from "@tabler/icons-react"

import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"

type CatalogResource = { key: string; label: string; group: string }
type CatalogAction = { key: string; resourceKey: string; label: string }

export type PermissionState = {
  pages: Record<string, { read: boolean; write: boolean }>
  actions: Set<string>
}

export function PermissionMatrix({
  resources,
  actions,
  value,
  onChange,
}: {
  resources: CatalogResource[]
  actions: CatalogAction[]
  value: PermissionState
  onChange: (next: PermissionState) => void
}) {
  const [query, setQuery] = useState("")
  const [expanded, setExpanded] = useState<Record<string, boolean>>({})

  const grouped = useMemo(() => {
    const map = new Map<string, CatalogResource[]>()
    for (const resource of resources) {
      if (query && !resource.label.toLowerCase().includes(query.toLowerCase()) && !resource.group.toLowerCase().includes(query.toLowerCase())) {
        continue
      }
      const rows = map.get(resource.group) ?? []
      rows.push(resource)
      map.set(resource.group, rows)
    }
    return [...map.entries()]
  }, [query, resources])

  const selectedCount = useMemo(() => {
    return Object.values(value.pages).filter((row) => row.read).length
  }, [value.pages])

  function patchPage(key: string, patch: Partial<{ read: boolean; write: boolean }>) {
    const current = value.pages[key] ?? { read: false, write: false }
    const next = {
      ...current,
      ...patch,
    }
    if (next.write) {
      next.read = true
    }
    if (!next.read) {
      next.write = false
    }
    const pages = { ...value.pages, [key]: next }
    onChange({ ...value, pages })
  }

  function setGroupAccess(group: string, mode: "read" | "write" | "clear") {
    const pages = { ...value.pages }
    for (const resource of resources.filter((row) => row.group === group)) {
      if (mode === "clear") {
        pages[resource.key] = { read: false, write: false }
      } else if (mode === "read") {
        pages[resource.key] = { read: true, write: false }
      } else {
        pages[resource.key] = { read: true, write: true }
      }
    }
    onChange({ ...value, pages })
  }

  function toggleAction(actionKey: string, enabled: boolean) {
    const next = new Set(value.actions)
    if (enabled) {
      next.add(actionKey)
    } else {
      next.delete(actionKey)
    }
    onChange({ ...value, actions: next })
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div className="grid w-full max-w-sm gap-2">
          <Label htmlFor="permission-search">Search pages</Label>
          <Input
            id="permission-search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Fee collections, students…"
          />
        </div>
        <p className="text-muted-foreground text-sm">{selectedCount} pages with read access</p>
      </div>
      <div className="space-y-4">
        {grouped.map(([group, rows]) => {
          const open = expanded[group] ?? true
          const groupActions = actions.filter((action) => rows.some((row) => row.key === action.resourceKey))
          return (
            <div key={group} className="rounded-lg border">
              <div className="flex flex-wrap items-center gap-2 border-b px-3 py-2">
                <Button type="button" variant="ghost" size="sm" onClick={() => setExpanded((state) => ({ ...state, [group]: !open }))}>
                  {open ? <IconChevronDown className="size-4" /> : <IconChevronRight className="size-4" />}
                  <span className="font-medium">{group}</span>
                </Button>
                <div className="ml-auto flex flex-wrap gap-2">
                  <Button type="button" variant="outline" size="sm" onClick={() => setGroupAccess(group, "read")}>
                    All read
                  </Button>
                  <Button type="button" variant="outline" size="sm" onClick={() => setGroupAccess(group, "write")}>
                    All write
                  </Button>
                  <Button type="button" variant="ghost" size="sm" onClick={() => setGroupAccess(group, "clear")}>
                    Clear
                  </Button>
                </div>
              </div>
              {open ? (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Page</TableHead>
                      <TableHead className="w-24 text-center">Read</TableHead>
                      <TableHead className="w-24 text-center">Write</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {rows.map((row) => {
                      const state = value.pages[row.key] ?? { read: false, write: false }
                      return (
                        <TableRow key={row.key}>
                          <TableCell>{row.label}</TableCell>
                          <TableCell className="text-center">
                            <Checkbox checked={state.read} onCheckedChange={(checked) => patchPage(row.key, { read: checked === true })} />
                          </TableCell>
                          <TableCell className="text-center">
                            <Checkbox checked={state.write} onCheckedChange={(checked) => patchPage(row.key, { write: checked === true })} />
                          </TableCell>
                        </TableRow>
                      )
                    })}
                  </TableBody>
                </Table>
              ) : null}
              {open && groupActions.length > 0 ? (
                <div className="space-y-2 border-t p-3">
                  <p className="text-sm font-medium">Sensitive actions</p>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {groupActions.map((action) => (
                      <label key={action.key} className="flex items-center gap-2 text-sm">
                        <Checkbox
                          checked={value.actions.has(action.key)}
                          onCheckedChange={(checked) => toggleAction(action.key, checked === true)}
                        />
                        <span>{action.label}</span>
                      </label>
                    ))}
                  </div>
                </div>
              ) : null}
            </div>
          )
        })}
      </div>
    </div>
  )
}