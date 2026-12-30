import { env } from "../../config"

/** Inbox for new school support tickets (worker sends via Resend). */
export function supportTicketNotifyEmail(): string {
  return process.env.SUPPORT_TICKET_NOTIFY_EMAIL?.trim() || "mmkerp@gmail.com"
}

function platformAdminTicketUrl(ticketId: string): string {
  const base =
    process.env.PLATFORM_ADMIN_PUBLIC_BASE_URL?.trim() ||
    (env.NODE_ENV === "production" ? "https://platform-admin.mmkerp.com" : "http://localhost:3000")
  return `${base.replace(/\/$/, "")}/sections/tickets?ticket=${ticketId}`
}

export type SupportTicketEmailContext = {
  ticketId: string
  ticketNumber: string
  schoolName: string
  schoolCode: string
  subject: string
  description: string
  submittedByName: string
  submittedByEmail: string
  submittedAt: string
  hasAttachment: boolean
}

export function buildSupportTicketNotificationEmail(ctx: SupportTicketEmailContext) {
  const subject = `[MMK Support] New Ticket – ${ctx.ticketNumber} – ${ctx.schoolName}`
  const ticketUrl = platformAdminTicketUrl(ctx.ticketId)
  const bodyText = [
    `A new support ticket was submitted.`,
    ``,
    `Ticket ID: ${ctx.ticketNumber}`,
    `School: ${ctx.schoolName} (${ctx.schoolCode})`,
    `Subject: ${ctx.subject}`,
    ``,
    `Description:`,
    ctx.description,
    ``,
    `Submitted by: ${ctx.submittedByName} <${ctx.submittedByEmail}>`,
    `Submitted at: ${ctx.submittedAt}`,
    `Attachment: ${ctx.hasAttachment ? "Yes (view in Platform Admin)" : "None"}`,
    ``,
    `Open in Platform Admin: ${ticketUrl}`,
  ].join("\n")

  const bodyHtml = `
    <p><strong>New support ticket</strong></p>
    <table style="font-size:14px;border-collapse:collapse;width:100%;">
      <tr><td style="padding:4px 8px 4px 0;color:#6b7280;">Ticket ID</td><td><strong>${escapeHtml(ctx.ticketNumber)}</strong></td></tr>
      <tr><td style="padding:4px 8px 4px 0;color:#6b7280;">School</td><td>${escapeHtml(ctx.schoolName)} (${escapeHtml(ctx.schoolCode)})</td></tr>
      <tr><td style="padding:4px 8px 4px 0;color:#6b7280;">Subject</td><td>${escapeHtml(ctx.subject)}</td></tr>
      <tr><td style="padding:4px 8px 4px 0;color:#6b7280;">Submitted by</td><td>${escapeHtml(ctx.submittedByName)} &lt;${escapeHtml(ctx.submittedByEmail)}&gt;</td></tr>
      <tr><td style="padding:4px 8px 4px 0;color:#6b7280;">Submitted at</td><td>${escapeHtml(ctx.submittedAt)}</td></tr>
      <tr><td style="padding:4px 8px 4px 0;color:#6b7280;">Attachment</td><td>${ctx.hasAttachment ? "Yes — sign in to Platform Admin to download" : "None"}</td></tr>
    </table>
    <p style="margin-top:16px;white-space:pre-wrap;">${escapeHtml(ctx.description)}</p>
    <p style="margin-top:20px;"><a href="${escapeHtml(ticketUrl)}">Open ticket in Platform Admin</a></p>
  `

  return {
    subject,
    text: bodyText,
    html: bodyHtml,
  }
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
}