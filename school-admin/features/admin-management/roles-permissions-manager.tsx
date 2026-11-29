"use client"

import { useCallback, useEffect, useState } from "react"
import { IconCopy, IconPlus } from "@tabler/icons-react"

import { ListEmptyState } from "@/components/list-empty-state"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Sheet, SheetContent, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { api } from "@/lib/api"
import { notifyApiFailure, notifySuccess } from "@/lib/notify"

import { PermissionMatrix, type PermissionState } from "./permission-matrix"

type RoleRow = {
  id: string
  name: string
  description: string
  status: string
  assignedCount: number
  createdAt: string
}

type Catalog = {
  resources: Array<{ key: string; label: string; group: string }>
  actions: Array<{ key: string; resourceKey: string; label: string }>
}

function emptyPermissionState(): PermissionState {
  return { pages: {}, actions: new Set() }
}

function stateFromRole(permissions: Array<{ resourceKey: string; read: boolean; write: boolean }>, actions: string[]) {
  const pages: PermissionState["pages"] = {}
  for (const row of permissions) {
    pages[row.resourceKey] = { read: row.read, write: row.write }
  }
  return { pages, actions: new Set(actions) }
}

function payloadFromState(state: PermissionState) {
  return {
    permissions: Object.entries(state.pages)
      .filter(([, value]) => value.read || value.write)
      .map(([resourceKey, value]) => ({ resourceKey, read: value.read, write: value.write })),
    actions: [...state.actions],
  }
}

export function RolesPermissionsManager() {
  const [roles, setRoles] = useState<RoleRow[]>([])
  const [catalog, setCatalog] = useState<Catalog | null>(null)
  const [loading, setLoading] = useState(true)
  const [sheetOpen, setSheetOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [name, setName] = useState("")
  const [description, setDescription] = useState("")
  const [permissions, setPermissions] = useState<PermissionState>(emptyPermissionState)
  const [saving, setSaving] = useState(false)

  const loadRoles = useCallback(async () => {
    setLoading(true)
    try {
      const result = await api<{ roles: RoleRow[] }>("/admin-roles?pageSize=100")
      setRoles(result.roles)
    } catch (caught) {
      notifyApiFailure(caught, "Roles could not be loaded")
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadRoles()
    void api<Catalog>("/authorization/catalog")
      .then(setCatalog)
      .catch(() => setCatalog(null))
  }, [loadRoles])

  async function openCreate() {
    setEditingId(null)
    setName("")
    setDescription("")
    setPermissions(emptyPermissionState())
    setSheetOpen(true)
  }

  async function openEdit(roleId: string) {
    try {
      const result = await api<{
        role: {
          id: string
          name: string
          description: string
          permissions: Array<{ resourceKey: string; read: boolean; write: boolean }>
          actions: string[]
        }
      }>(`/admin-roles/${roleId}`)
      setEditingId(roleId)
      setName(result.role.name)
      setDescription(result.role.description)
      setPermissions(stateFromRole(result.role.permissions, result.role.actions))
      setSheetOpen(true)
    } catch (caught) {
      notifyApiFailure(caught, "Role details could not be loaded")
    }
  }

  async function saveRole() {
    if (!name.trim()) {
      notifyApiFailure(new Error("Name required"), "Enter a role name")
      return
    }
    setSaving(true)
    try {
      const body = {
        name: name.trim(),
        description: description.trim(),
        ...payloadFromState(permissions),
      }
      if (editingId) {
        await api(`/admin-roles/${editingId}`, { method: "PATCH", body: JSON.stringify(body) })
        notifySuccess("Role updated")
      } else {
        await api("/admin-roles", { method: "POST", body: JSON.stringify(body) })
        notifySuccess("Role created")
      }
      setSheetOpen(false)
      await loadRoles()
    } catch (caught) {
      notifyApiFailure(caught, "Role could not be saved")
    } finally {
      setSaving(false)
    }
  }

  async function duplicateRole(roleId: string) {
    try {
      await api(`/admin-roles/${roleId}/duplicate`, { method: "POST", body: JSON.stringify({}) })
      notifySuccess("Role duplicated")
      await loadRoles()
    } catch (caught) {
      notifyApiFailure(caught, "Role could not be duplicated")
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-end">
        <Button onClick={() => void openCreate()}>
          <IconPlus className="size-4" />
          Create role
        </Button>
      </div>
      {loading ? (
        <p className="text-muted-foreground text-sm">Loading roles…</p>
      ) : (
        <div className="overflow-x-auto rounded-lg border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Role</TableHead>
                <TableHead>Description</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Administrators</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {roles.length === 0 ? (
                <TableRow className="hover:bg-transparent">
                  <TableCell colSpan={5} className="p-0">
                    <ListEmptyState
                      title="No roles yet"
                      description="Create a role (for example Finance Admin) and choose which pages and actions administrators may use."
                      size="md"
                      className="py-14"
                    />
                  </TableCell>
                </TableRow>
              ) : (
                roles.map((role) => (
                  <TableRow key={role.id}>
                    <TableCell className="font-medium">{role.name}</TableCell>
                    <TableCell className="max-w-md truncate">{role.description || "—"}</TableCell>
                    <TableCell>{role.status}</TableCell>
                    <TableCell>{role.assignedCount}</TableCell>
                    <TableCell className="space-x-2 text-right">
                      <Button variant="outline" size="sm" onClick={() => void openEdit(role.id)}>
                        Edit
                      </Button>
                      <Button variant="ghost" size="sm" onClick={() => void duplicateRole(role.id)}>
                        <IconCopy className="size-4" />
                        Duplicate
                      </Button>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      )}

      <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
        <SheetContent side="right" className="flex w-full flex-col gap-0 overflow-y-auto sm:max-w-2xl">
          <SheetHeader className="border-b px-6 py-4 pr-12">
            <SheetTitle>{editingId ? "Edit role" : "Create role"}</SheetTitle>
          </SheetHeader>
          <div className="space-y-4 px-6 py-6">
            <div className="grid gap-2">
              <Label htmlFor="role-name">Role name</Label>
              <Input id="role-name" value={name} onChange={(event) => setName(event.target.value)} />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="role-description">Description</Label>
              <textarea
                id="role-description"
                className="min-h-20 w-full rounded-lg border border-input bg-transparent px-3 py-2 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                rows={3}
              />
            </div>
            {catalog ? (
              <PermissionMatrix
                resources={catalog.resources}
                actions={catalog.actions}
                value={permissions}
                onChange={setPermissions}
              />
            ) : (
              <p className="text-muted-foreground text-sm">Loading permission catalog…</p>
            )}
          </div>
          <SheetFooter className="border-t px-6 pt-4 pb-6">
            <Button className="w-full sm:w-auto" disabled={saving || !catalog} onClick={() => void saveRole()}>
              Save role
            </Button>
          </SheetFooter>
        </SheetContent>
      </Sheet>
    </div>
  )
}