"use client"

import { useEffect, useMemo, useState } from "react"
import { IconChevronRight, IconSearch } from "@tabler/icons-react"
import { defaultEnabledFeatureKeys, expandFeatureSelection, featureByKey } from "@/lib/entitlements"

import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { api } from "@/lib/api"
import { mergeCatalogue, type CatalogueFeature } from "@/lib/school-features-summary"

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  value: Set<string>
  onApply: (keys: Set<string>) => void
}

export function SchoolFeatureSelector({ open, onOpenChange, value, onApply }: Props) {
  const [draft, setDraft] = useState<Set<string>>(new Set(value))
  const [search, setSearch] = useState("")
  const [catalogue, setCatalogue] = useState<CatalogueFeature[]>([])

  useEffect(() => {
    if (!open) {
      return
    }
    setDraft(new Set(value))
    void api<{ features: CatalogueFeature[] }>("/features/catalogue")
      .then((result) => setCatalogue(result.features))
      .catch(() => setCatalogue([]))
  }, [open, value])

  const categories = useMemo(() => {
    const map = new Map<string, CatalogueFeature[]>()
    const source = mergeCatalogue(catalogue)
    const query = search.trim().toLowerCase()
    for (const row of source) {
      if (row.isCore) {
        continue
      }
      if (query && !row.name.toLowerCase().includes(query) && !row.key.includes(query)) {
        continue
      }
      const list = map.get(row.category) ?? []
      list.push({
        key: row.key,
        name: row.name,
        description: row.description,
        category: row.category,
        parentKey: row.parentKey,
        isCore: row.isCore,
        dependsOn: [...row.dependsOn],
        displayOrder: row.displayOrder,
      })
      map.set(row.category, list)
    }
    for (const [, list] of map) {
      list.sort((a, b) => a.displayOrder - b.displayOrder)
    }
    return [...map.entries()]
  }, [catalogue, search])

  const selectableFeatures = useMemo(
    () => mergeCatalogue(catalogue).filter((row) => !row.isCore),
    [catalogue],
  )

  const totalFeatureCount = selectableFeatures.length

  const selectedFeatureCount = useMemo(() => {
    let count = 0
    for (const row of selectableFeatures) {
      if (draft.has(row.key)) {
        count += 1
      }
    }
    return count
  }, [draft, selectableFeatures])

  function toggle(key: string, checked: boolean) {
    setDraft((prev) => {
      const next = new Set(prev)
      if (checked) {
        next.add(key)
        for (const dep of expandFeatureSelection([key])) {
          next.add(dep)
        }
      } else {
        next.delete(key)
        const feature = featureByKey(key)
        if (feature?.parentKey === null) {
          for (const child of mergeCatalogue(catalogue)) {
            if (child.parentKey === key || isDescendant(child.key, key)) {
              next.delete(child.key)
            }
          }
        }
      }
      return next
    })
  }

  function isDescendant(key: string, ancestor: string): boolean {
    let parent = featureByKey(key)?.parentKey
    while (parent) {
      if (parent === ancestor) {
        return true
      }
      parent = featureByKey(parent)?.parentKey ?? null
    }
    return false
  }

  function selectCategory(category: string, enabled: boolean) {
    const rows = categories.find(([name]) => name === category)?.[1] ?? []
    setDraft((prev) => {
      const next = new Set(prev)
      for (const row of rows) {
        if (enabled) {
          next.add(row.key)
          for (const dep of expandFeatureSelection([row.key])) {
            next.add(dep)
          }
        } else if (!featureByKey(row.key)?.isCore) {
          next.delete(row.key)
        }
      }
      return next
    })
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton
        className="flex h-[calc(100vh-4rem)] w-[calc(100vw-24rem)] max-w-none flex-col gap-0 overflow-hidden p-0 sm:max-w-none"
      >
        <DialogHeader className="shrink-0 gap-3 border-b px-6 py-4 text-left">
          <DialogTitle className="text-lg">School features & modules</DialogTitle>
          <DialogDescription>
            Choose product features available to this school. Core setup and security features always remain enabled.
          </DialogDescription>
          <div className="relative">
            <IconSearch className="text-muted-foreground absolute top-1/2 left-3 size-4 -translate-y-1/2" />
            <Input
              className="pl-9"
              placeholder="Search features"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </div>
          <p className="text-muted-foreground text-sm">
            {selectedFeatureCount} of {totalFeatureCount} features selected
          </p>
        </DialogHeader>
        <div className="min-h-0 flex-1 overflow-y-auto px-6 py-4">
          {categories.map(([category, rows]) => (
            <Collapsible
              key={category}
              defaultOpen
              className="group/category border-b border-border/60 py-4 first:pt-0 last:border-b-0"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <CollapsibleTrigger
                  className="flex min-w-0 flex-1 items-center gap-2 rounded-md py-1 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <IconChevronRight className="text-muted-foreground size-4 shrink-0 transition-transform group-data-open/category:rotate-90" />
                  <span className="font-medium">{category}</span>
                  <span className="text-muted-foreground text-sm font-normal">({rows.length})</span>
                </CollapsibleTrigger>
                <div className="flex gap-2">
                  <Button type="button" variant="outline" size="sm" onClick={() => selectCategory(category, true)}>
                    Select all
                  </Button>
                  <Button type="button" variant="outline" size="sm" onClick={() => selectCategory(category, false)}>
                    Clear all
                  </Button>
                </div>
              </div>
              <CollapsibleContent className="pt-3 data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0">
                <ul className="flex flex-col gap-3">
                  {rows.map((row) => {
                    const feature = featureByKey(row.key)
                    const depends =
                      feature?.dependsOn
                        .map((key) => featureByKey(key)?.name ?? key)
                        .filter(Boolean)
                        .join(", ") ?? ""
                    return (
                      <li key={row.key} className="flex gap-3 rounded-md border p-3">
                        <Checkbox
                          id={`feature-${row.key}`}
                          checked={draft.has(row.key)}
                          onCheckedChange={(checked) => toggle(row.key, checked === true)}
                        />
                        <div className="flex flex-col gap-1">
                          <Label htmlFor={`feature-${row.key}`} className="font-medium">
                            {row.name}
                          </Label>
                          <p className="text-muted-foreground text-sm">{row.description}</p>
                          {depends ? (
                            <p className="text-muted-foreground text-xs">Requires: {depends}</p>
                          ) : null}
                        </div>
                      </li>
                    )
                  })}
                </ul>
              </CollapsibleContent>
            </Collapsible>
          ))}
        </div>
        <DialogFooter className="mx-0 mb-0 shrink-0 rounded-none border-t bg-background px-6 py-4 sm:justify-end">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            type="button"
            onClick={() => {
              onApply(expandFeatureSelection(draft))
              onOpenChange(false)
            }}
          >
            Apply selection
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export function defaultFeatureKeySet(): Set<string> {
  return new Set(defaultEnabledFeatureKeys())
}