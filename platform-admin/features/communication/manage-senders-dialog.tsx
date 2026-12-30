"use client"

import { useCallback, useEffect, useState } from "react"
import { IconPlus } from "@tabler/icons-react"

import { StatusBadge } from "@/components/status-badge"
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
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import type { EligibleDomain, EmailSender } from "@/lib/email/api"
import {
  createSender,
  fetchDomains,
  fetchSenders,
  setDefaultSender,
  setSenderActive,
  updateSender,
} from "@/lib/email/api"
import { notifyApiFailure, notifySuccess } from "@/lib/notify"

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  onSendersChange: () => void
}

export function ManageSendersDialog({ open, onOpenChange, onSendersChange }: Props) {
  const [senders, setSenders] = useState<EmailSender[]>([])
  const [domains, setDomains] = useState<EligibleDomain[]>([])
  const [editorOpen, setEditorOpen] = useState(false)
  const [editing, setEditing] = useState<EmailSender | null>(null)
  const [displayName, setDisplayName] = useState("")
  const [emailAddress, setEmailAddress] = useState("")
  const [domain, setDomain] = useState("")
  const [replyTo, setReplyTo] = useState("")
  const [isDefault, setIsDefault] = useState(false)
  const [isActive, setIsActive] = useState(true)
  const [saving, setSaving] = useState(false)

  const load = useCallback(async () => {
    try {
      const [senderRes, domainRes] = await Promise.all([fetchSenders(true), fetchDomains()])
      setSenders(senderRes.senders)
      setDomains(domainRes.domains)
    } catch (error) {
      notifyApiFailure(error, "Could not load senders")
    }
  }, [])

  useEffect(() => {
    if (open) {
      void load()
    }
  }, [open, load])

  function openCreate() {
    setEditing(null)
    setDisplayName("")
    setEmailAddress("")
    setDomain(domains.find((d) => d.canSend)?.name ?? "")
    setReplyTo("")
    setIsDefault(senders.length === 0)
    setIsActive(true)
    setEditorOpen(true)
  }

  function openEdit(sender: EmailSender) {
    setEditing(sender)
    setDisplayName(sender.displayName)
    setEmailAddress(sender.emailAddress)
    setDomain(sender.domain)
    setReplyTo(sender.replyTo ?? "")
    setIsDefault(sender.isDefault)
    setIsActive(sender.isActive)
    setEditorOpen(true)
  }

  async function saveSender() {
    setSaving(true)
    try {
      const body = {
        displayName,
        emailAddress,
        domain,
        replyTo: replyTo.trim() || null,
        isDefault,
        isActive,
      }
      if (editing) {
        await updateSender(editing.id, body)
        notifySuccess("Sender updated.")
      } else {
        await createSender(body)
        notifySuccess("Sender added.")
      }
      setEditorOpen(false)
      await load()
      onSendersChange()
    } catch (error) {
      notifyApiFailure(error, "Could not load senders")
    } finally {
      setSaving(false)
    }
  }

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="flex max-h-[92vh] w-[min(72rem,calc(100vw-2rem))] max-w-[calc(100vw-2rem)] flex-col overflow-hidden sm:max-w-6xl">
          <DialogHeader>
            <DialogTitle>Manage Sender Addresses</DialogTitle>
            <DialogDescription>
              Manage the email addresses available for sending emails from MMK Platform Admin.
            </DialogDescription>
          </DialogHeader>
          <div className="flex justify-end">
            <Button type="button" onClick={openCreate}>
              <IconPlus className="size-4" />
              Add Sender
            </Button>
          </div>
          <div className="min-h-0 flex-1 overflow-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Email</TableHead>
                <TableHead>Domain</TableHead>
                <TableHead>Verification</TableHead>
                <TableHead>Default</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {senders.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="text-muted-foreground py-8 text-center">
                    No senders yet. Add a verified domain sender to start composing.
                  </TableCell>
                </TableRow>
              ) : (
                senders.map((sender) => (
                  <TableRow key={sender.id}>
                    <TableCell>{sender.displayName}</TableCell>
                    <TableCell>{sender.emailAddress}</TableCell>
                    <TableCell>{sender.domain}</TableCell>
                    <TableCell>
                      <StatusBadge value={sender.verificationStatus} />
                    </TableCell>
                    <TableCell>{sender.isDefault ? "Yes" : "—"}</TableCell>
                    <TableCell>
                      <StatusBadge value={sender.isActive ? "active" : "inactive"} />
                    </TableCell>
                    <TableCell className="space-x-2 text-right">
                      <Button type="button" size="sm" variant="outline" onClick={() => openEdit(sender)}>
                        Edit
                      </Button>
                      {!sender.isDefault ? (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() =>
                            void setDefaultSender(sender.id)
                              .then(() => load())
                              .then(onSendersChange)
                              .catch((error) => notifyApiFailure(error, "Update failed"))
                          }
                        >
                          Set default
                        </Button>
                      ) : null}
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          void setSenderActive(sender.id, !sender.isActive)
                            .then(() => load())
                            .then(onSendersChange)
                            .catch((error) => notifyApiFailure(error, "Update failed"))
                        }
                      >
                        {sender.isActive ? "Deactivate" : "Activate"}
                      </Button>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={editorOpen} onOpenChange={setEditorOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{editing ? "Edit Sender" : "Add Sender"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="sender-name">Sender name</Label>
              <Input
                id="sender-name"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="MMK Support"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="sender-email">Email address</Label>
              <Input
                id="sender-email"
                value={emailAddress}
                onChange={(e) => setEmailAddress(e.target.value)}
                placeholder="support@mmkerp.com"
              />
            </div>
            <div className="space-y-2">
              <Label>Domain</Label>
              <Select value={domain} onValueChange={(v) => v && setDomain(v)}>
                <SelectTrigger>
                  <SelectValue placeholder="Select verified domain" />
                </SelectTrigger>
                <SelectContent>
                  {domains.map((d) => (
                    <SelectItem key={d.name} value={d.name} disabled={!d.canSend}>
                      {d.name} ({d.status})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="sender-reply">Reply-To (optional)</Label>
              <Input
                id="sender-reply"
                value={replyTo}
                onChange={(e) => setReplyTo(e.target.value)}
                placeholder="support@mmkerp.com"
              />
            </div>
            <label className="flex items-center gap-2 text-sm">
              <Checkbox checked={isDefault} onCheckedChange={(v) => setIsDefault(v === true)} />
              Set as default
            </label>
            <label className="flex items-center gap-2 text-sm">
              <Checkbox checked={isActive} onCheckedChange={(v) => setIsActive(v === true)} />
              Active
            </label>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setEditorOpen(false)}>
              Cancel
            </Button>
            <Button type="button" disabled={saving} onClick={() => void saveSender()}>
              Save Sender
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}