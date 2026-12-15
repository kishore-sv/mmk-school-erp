"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import {
  IconCrown,
  IconLoader2,
  IconSearch,
  IconSquare,
  IconSquareCheck,
  IconUserMinus,
  IconUserPlus,
} from "@tabler/icons-react"

import { ChatConversationAvatar } from "@/components/chat/chat-conversation-avatar"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { parentAvatarGradientStyle } from "@/lib/parent-avatar-gradient"
import {
  addClassGroupMembers,
  fetchClassGroupInfo,
  removeClassGroupMember,
  searchEligibleGroupMembers,
  type ClassGroupInfo,
  type ClassGroupMember,
  type EligibleGroupParent,
} from "@/lib/chat/api"
import { CHAT_PARTICIPANTS_UPDATE_EVENT } from "@/lib/chat/use-chat-realtime"
import { cn } from "@/lib/utils"

type ChatGroupInfoPanelProps = {
  conversationId: string
  open: boolean
  onOpenChange: (open: boolean) => void
}

function memberAvatar(member: ClassGroupMember) {
  if (member.role === "group_admin") {
    return (
      <Avatar className="size-10">
        {member.photoUrl ? <AvatarImage src={member.photoUrl} alt={member.displayName} /> : null}
        <AvatarFallback className="text-xs font-medium">
          {member.displayName
            .split(/\s+/)
            .map((p) => p.charAt(0))
            .join("")
            .slice(0, 2) || "T"}
        </AvatarFallback>
      </Avatar>
    )
  }
  return (
    <Avatar className="size-10">
      {member.photoUrl ? <AvatarImage src={member.photoUrl} alt={member.displayName} /> : null}
      <AvatarFallback
        className="text-xs font-semibold text-white"
        style={parentAvatarGradientStyle(member.avatarSeed)}
      >
        {member.displayName.trim().charAt(0).toUpperCase() || "P"}
      </AvatarFallback>
    </Avatar>
  )
}

export function ChatGroupInfoPanel({ conversationId, open, onOpenChange }: ChatGroupInfoPanelProps) {
  const [group, setGroup] = useState<ClassGroupInfo | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [memberQuery, setMemberQuery] = useState("")

  const [addOpen, setAddOpen] = useState(false)
  const [eligibleQuery, setEligibleQuery] = useState("")
  const [eligibleLoading, setEligibleLoading] = useState(false)
  const [eligible, setEligible] = useState<EligibleGroupParent[]>([])
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  const [addSubmitting, setAddSubmitting] = useState(false)
  const [addConfirmOpen, setAddConfirmOpen] = useState(false)

  const [removeTarget, setRemoveTarget] = useState<ClassGroupMember | null>(null)
  const [removeSubmitting, setRemoveSubmitting] = useState(false)

  const loadGroup = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const result = await fetchClassGroupInfo(conversationId)
      setGroup(result.group)
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load group information.")
      setGroup(null)
    } finally {
      setLoading(false)
    }
  }, [conversationId])

  useEffect(() => {
    if (!open) {
      return
    }
    void loadGroup()
  }, [open, loadGroup])

  useEffect(() => {
    if (!open || typeof window === "undefined") {
      return
    }
    const onParticipants = (event: Event) => {
      const detail = (event as CustomEvent<{ conversationId: string }>).detail
      if (detail?.conversationId === conversationId) {
        void loadGroup()
      }
    }
    window.addEventListener(CHAT_PARTICIPANTS_UPDATE_EVENT, onParticipants)
    return () => window.removeEventListener(CHAT_PARTICIPANTS_UPDATE_EVENT, onParticipants)
  }, [conversationId, loadGroup, open])

  const filteredMembers = useMemo(() => {
    if (!group) {
      return []
    }
    const q = memberQuery.trim().toLowerCase()
    if (!q) {
      return group.members
    }
    return group.members.filter((m) => {
      if (m.displayName.toLowerCase().includes(q)) {
        return true
      }
      return m.studentNames.some((s) => s.toLowerCase().includes(q))
    })
  }, [group, memberQuery])

  const loadEligible = useCallback(async () => {
    setEligibleLoading(true)
    try {
      const result = await searchEligibleGroupMembers(conversationId, eligibleQuery)
      setEligible(result.items)
    } catch {
      setEligible([])
    } finally {
      setEligibleLoading(false)
    }
  }, [conversationId, eligibleQuery])

  useEffect(() => {
    if (!addOpen) {
      return
    }
    const timer = window.setTimeout(() => {
      void loadEligible()
    }, 250)
    return () => window.clearTimeout(timer)
  }, [addOpen, loadEligible])

  const toggleSelected = (parentAccountId: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev)
      if (next.has(parentAccountId)) {
        next.delete(parentAccountId)
      } else {
        next.add(parentAccountId)
      }
      return next
    })
  }

  const handleAddMembers = async () => {
    if (selectedIds.size === 0) {
      return
    }
    setAddSubmitting(true)
    try {
      const result = await addClassGroupMembers(conversationId, [...selectedIds])
      setGroup(result.group)
      setAddOpen(false)
      setAddConfirmOpen(false)
      setSelectedIds(new Set())
      setEligibleQuery("")
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not add members.")
    } finally {
      setAddSubmitting(false)
    }
  }

  const handleRemove = async () => {
    if (!removeTarget?.parentAccountId) {
      return
    }
    setRemoveSubmitting(true)
    try {
      const result = await removeClassGroupMember(conversationId, removeTarget.parentAccountId)
      setGroup(result.group)
      setRemoveTarget(null)
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not remove member.")
    } finally {
      setRemoveSubmitting(false)
    }
  }

  const adminLabel =
    group?.administrators.map((a) => a.displayName).join(", ") || "Class teacher"

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="flex max-h-[min(90vh,800px)] max-w-lg flex-col gap-0 overflow-hidden p-0 sm:max-w-lg">
          {loading && !group ? (
            <div className="flex items-center justify-center py-16">
              <IconLoader2 className="text-muted-foreground size-8 animate-spin" />
            </div>
          ) : error && !group ? (
            <div className="text-destructive p-6 text-sm">{error}</div>
          ) : group ? (
            <>
              <div className="bg-muted/40 border-b px-6 py-6 text-center">
                <ChatConversationAvatar
                  avatar={group.avatar}
                  size="lg"
                  className="mx-auto size-20! text-lg"
                  gradeName={group.gradeName}
                  sectionName={group.sectionName}
                />
                <h2 className="mt-4 text-lg font-semibold">{group.title ?? "Class group"}</h2>
                <p className="text-muted-foreground mt-1 text-sm">
                  {[group.academicYearName, group.gradeName, group.sectionName].filter(Boolean).join(" · ")}
                </p>
                <p className="text-muted-foreground mt-2 text-xs">
                  {group.memberCount} member{group.memberCount === 1 ? "" : "s"}
                </p>
                <p className="text-muted-foreground mt-1 text-xs">
                  Group admin: <span className="text-foreground font-medium">{adminLabel}</span>
                </p>
              </div>

              {group.canManageMembers ? (
                <div className="border-b px-4 py-3">
                  <Button type="button" variant="outline" className="w-full justify-start gap-2" onClick={() => setAddOpen(true)}>
                    <IconUserPlus className="size-4" />
                    Add member
                  </Button>
                </div>
              ) : null}

              <div className="border-b px-4 py-3">
                <div className="relative">
                  <IconSearch className="text-muted-foreground pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2" />
                  <Input
                    value={memberQuery}
                    onChange={(e) => setMemberQuery(e.target.value)}
                    placeholder="Search members"
                    className="pl-9"
                  />
                </div>
              </div>

              <div className="min-h-0 flex-1 overflow-y-auto px-2 py-2">
                {error ? <p className="text-destructive px-2 py-1 text-xs">{error}</p> : null}
                <ul className="space-y-1">
                  {filteredMembers.map((member) => (
                    <li
                      key={member.staffAccountId ?? member.parentAccountId ?? member.displayName}
                      className="hover:bg-muted/60 flex items-center gap-3 rounded-lg px-2 py-2"
                    >
                      {memberAvatar(member)}
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="truncate text-sm font-medium">{member.displayName}</span>
                          {member.role === "group_admin" ? (
                            <Badge variant="secondary" className="gap-1 text-[10px]">
                              <IconCrown className="size-3" />
                              Group admin
                            </Badge>
                          ) : (
                            <span className="text-muted-foreground text-xs">Parent</span>
                          )}
                        </div>
                        {member.studentNames.length > 0 ? (
                          <p className="text-muted-foreground truncate text-xs">
                            Student{member.studentNames.length > 1 ? "s" : ""}: {member.studentNames.join(", ")}
                          </p>
                        ) : null}
                      </div>
                      {group.canManageMembers && member.parentAccountId ? (
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          className="text-destructive hover:text-destructive shrink-0"
                          onClick={() => setRemoveTarget(member)}
                          aria-label={`Remove ${member.displayName}`}
                        >
                          <IconUserMinus className="size-4" />
                        </Button>
                      ) : null}
                    </li>
                  ))}
                </ul>
                {filteredMembers.length === 0 ? (
                  <p className="text-muted-foreground py-8 text-center text-sm">No members match your search.</p>
                ) : null}
              </div>
            </>
          ) : null}
        </DialogContent>
      </Dialog>

      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="flex max-h-[85vh] max-w-md flex-col gap-0 overflow-hidden p-0">
          <DialogHeader className="border-b px-4 py-4">
            <DialogTitle>Add members</DialogTitle>
            <DialogDescription>Parents with children in this class and section</DialogDescription>
          </DialogHeader>
          <div className="border-b px-4 py-3">
            <div className="relative">
              <IconSearch className="text-muted-foreground pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2" />
              <Input
                value={eligibleQuery}
                onChange={(e) => setEligibleQuery(e.target.value)}
                placeholder="Search parents or students"
                className="pl-9"
              />
            </div>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto px-2 py-2">
            {eligibleLoading ? (
              <div className="flex justify-center py-8">
                <IconLoader2 className="text-muted-foreground size-6 animate-spin" />
              </div>
            ) : eligible.length === 0 ? (
              <p className="text-muted-foreground py-8 text-center text-sm">No eligible parents to add.</p>
            ) : (
              <ul className="space-y-1">
                {eligible.map((item) => {
                  const checked = selectedIds.has(item.parentAccountId)
                  return (
                    <li key={item.parentAccountId}>
                      <button
                        type="button"
                        className={cn(
                          "hover:bg-muted/60 flex w-full items-center gap-3 rounded-lg px-2 py-2 text-left",
                          checked && "bg-muted/40",
                        )}
                        onClick={() => toggleSelected(item.parentAccountId)}
                      >
                        {checked ? (
                          <IconSquareCheck className="text-primary size-5 shrink-0" aria-hidden />
                        ) : (
                          <IconSquare className="text-muted-foreground size-5 shrink-0" aria-hidden />
                        )}
                        <Avatar className="size-9">
                          {item.photoUrl ? <AvatarImage src={item.photoUrl} alt={item.parentName} /> : null}
                          <AvatarFallback
                            className="text-xs font-semibold text-white"
                            style={parentAvatarGradientStyle(item.avatarSeed)}
                          >
                            {item.parentName.trim().charAt(0).toUpperCase() || "P"}
                          </AvatarFallback>
                        </Avatar>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium">{item.parentName}</p>
                          <p className="text-muted-foreground truncate text-xs">
                            {item.studentNames.join(", ")}
                          </p>
                        </div>
                      </button>
                    </li>
                  )
                })}
              </ul>
            )}
          </div>
          <DialogFooter className="border-t px-4 py-3">
            <Button type="button" variant="ghost" onClick={() => setAddOpen(false)}>
              Cancel
            </Button>
            <Button
              type="button"
              disabled={selectedIds.size === 0}
              onClick={() => setAddConfirmOpen(true)}
            >
              Add {selectedIds.size > 0 ? `(${selectedIds.size})` : ""}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={addConfirmOpen} onOpenChange={setAddConfirmOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Add selected members?</DialogTitle>
            <DialogDescription>
              {selectedIds.size} parent{selectedIds.size === 1 ? "" : "s"} will join this group and can read class
              messages.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => setAddConfirmOpen(false)}>
              Cancel
            </Button>
            <Button type="button" disabled={addSubmitting} onClick={() => void handleAddMembers()}>
              {addSubmitting ? <IconLoader2 className="size-4 animate-spin" /> : "Confirm"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(removeTarget)} onOpenChange={(next) => !next && setRemoveTarget(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Remove member?</DialogTitle>
            <DialogDescription>
              {removeTarget ? (
                <>
                  <span className="text-foreground font-medium">{removeTarget.displayName}</span>
                  {removeTarget.studentNames.length > 0 ? (
                    <> (student: {removeTarget.studentNames.join(", ")})</>
                  ) : null}{" "}
                  will lose access to this group. Past messages stay in the chat history.
                </>
              ) : null}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => setRemoveTarget(null)}>
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={removeSubmitting}
              onClick={() => void handleRemove()}
            >
              {removeSubmitting ? <IconLoader2 className="size-4 animate-spin" /> : "Remove"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}