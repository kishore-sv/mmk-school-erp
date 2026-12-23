"use client"

import { useEffect, useState } from "react"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"
import { api } from "@/lib/api"
import { notifyApiFailure, notifySuccess } from "@/lib/notify"

type Settings = {
  supportEmail: string
  supportPhone: string
  emailEnabled: boolean
  phoneEnabled: boolean
  supportAvailability: string
  supportMessage: string
}

const empty: Settings = {
  supportEmail: "",
  supportPhone: "",
  emailEnabled: false,
  phoneEnabled: false,
  supportAvailability: "",
  supportMessage: "",
}

function ContactPreview({ settings }: { settings: Settings }) {
  const hasEmail = settings.emailEnabled && settings.supportEmail.trim()
  const hasPhone = settings.phoneEnabled && settings.supportPhone.trim()
  const hasAny = hasEmail || hasPhone

  return (
    <Card className="border-dashed">
      <CardHeader className="pb-2">
        <CardTitle className="text-base">Portal preview</CardTitle>
        <CardDescription>How students, parents, and teachers will see this section.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-2 text-sm">
        {settings.supportMessage.trim() ? (
          <p className="text-muted-foreground">{settings.supportMessage}</p>
        ) : null}
        {hasEmail ? (
          <p>
            <span className="text-muted-foreground">Email: </span>
            {settings.supportEmail}
          </p>
        ) : null}
        {hasPhone ? (
          <p>
            <span className="text-muted-foreground">Phone: </span>
            {settings.supportPhone}
          </p>
        ) : null}
        {settings.supportAvailability.trim() ? (
          <p className="text-muted-foreground">{settings.supportAvailability}</p>
        ) : null}
        {!hasAny ? (
          <p className="text-muted-foreground italic">
            No contact methods enabled - portals will show a message asking users to contact school administration.
          </p>
        ) : null}
      </CardContent>
    </Card>
  )
}

export function HelpSupportSettings() {
  const [values, setValues] = useState<Settings>(empty)
  const [pending, setPending] = useState(false)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    void api<{ settings: Settings }>("/help-support/settings")
      .then((res) => setValues(res.settings))
      .catch((caught) => notifyApiFailure(caught, "Settings could not be loaded"))
      .finally(() => setLoading(false))
  }, [])

  async function save() {
    setPending(true)
    try {
      const res = await api<{ settings: Settings }>("/help-support/settings", {
        method: "PATCH",
        body: JSON.stringify(values),
      })
      setValues(res.settings)
      notifySuccess("Help & Support contact saved.")
    } catch (caught) {
      notifyApiFailure(caught, "Settings could not be saved")
    } finally {
      setPending(false)
    }
  }

  if (loading) {
    return <p className="text-muted-foreground text-sm">Loading settings…</p>
  }

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <div className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>School support contact</CardTitle>
            <CardDescription>Shown on Help & Support in the student, parent, and teacher portals.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="support-email">Support email</Label>
              <Input
                id="support-email"
                type="email"
                value={values.supportEmail}
                onChange={(e) => setValues((v) => ({ ...v, supportEmail: e.target.value }))}
                placeholder="support@yourschool.edu"
              />
              <div className="flex items-center justify-between gap-4">
                <Label htmlFor="email-enabled" className="text-muted-foreground font-normal">
                  Enable email contact
                </Label>
                <Switch
                  id="email-enabled"
                  checked={values.emailEnabled}
                  onCheckedChange={(checked) => setValues((v) => ({ ...v, emailEnabled: checked }))}
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="support-phone">Support phone</Label>
              <Input
                id="support-phone"
                value={values.supportPhone}
                onChange={(e) => setValues((v) => ({ ...v, supportPhone: e.target.value }))}
                placeholder="+91 98400 12345"
              />
              <div className="flex items-center justify-between gap-4">
                <Label htmlFor="phone-enabled" className="text-muted-foreground font-normal">
                  Enable phone contact
                </Label>
                <Switch
                  id="phone-enabled"
                  checked={values.phoneEnabled}
                  onCheckedChange={(checked) => setValues((v) => ({ ...v, phoneEnabled: checked }))}
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="support-availability">Support availability (optional)</Label>
              <Input
                id="support-availability"
                value={values.supportAvailability}
                onChange={(e) => setValues((v) => ({ ...v, supportAvailability: e.target.value }))}
                placeholder="Monday–Saturday, 9:00 AM–4:00 PM"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="support-message">Support message (optional)</Label>
              <Textarea
                id="support-message"
                value={values.supportMessage}
                onChange={(e) => setValues((v) => ({ ...v, supportMessage: e.target.value }))}
                placeholder="For admissions and fee queries, please mention your child's class."
                rows={3}
              />
            </div>
            <Button onClick={() => void save()} disabled={pending}>
              {pending ? "Saving…" : "Save changes"}
            </Button>
          </CardContent>
        </Card>
      </div>
      <ContactPreview settings={values} />
    </div>
  )
}