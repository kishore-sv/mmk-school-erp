type TransactionalEmailLayoutBase = {
  schoolName?: string
  supportEmail?: string
  productName?: string
}

export type TransactionalEmailHtmlInput = TransactionalEmailLayoutBase & {
  bodyHtml: string
}

export type TransactionalEmailTextInput = TransactionalEmailLayoutBase & {
  bodyText: string
}

const DEFAULT_PRODUCT = "MMK School ERP"

export function wrapTransactionalHtml(input: TransactionalEmailHtmlInput): string {
  const product = input.productName ?? DEFAULT_PRODUCT
  const schoolLine = input.schoolName
    ? `<p style="margin:0 0 16px;font-size:14px;color:#374151;">${escapeHtml(input.schoolName)}</p>`
    : ""
  const support = input.supportEmail
    ? `<p style="margin:16px 0 0;font-size:12px;color:#6b7280;">Support: <a href="mailto:${escapeHtml(input.supportEmail)}">${escapeHtml(input.supportEmail)}</a></p>`
    : ""
  return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/></head>
<body style="margin:0;padding:24px;background:#f3f4f6;font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;">
  <div style="max-width:560px;margin:0 auto;background:#ffffff;border-radius:8px;padding:24px;border:1px solid #e5e7eb;">
    <p style="margin:0 0 8px;font-size:12px;font-weight:600;letter-spacing:0.04em;text-transform:uppercase;color:#6b7280;">${escapeHtml(product)}</p>
    ${schoolLine}
    <div style="font-size:15px;line-height:1.6;color:#111827;">${input.bodyHtml}</div>
    <hr style="margin:24px 0;border:none;border-top:1px solid #e5e7eb;"/>
    <p style="margin:0;font-size:12px;color:#9ca3af;">You received this transactional email from ${escapeHtml(product)}.</p>
    ${support}
  </div>
</body>
</html>`
}

export function wrapTransactionalText(input: TransactionalEmailTextInput): string {
  const product = input.productName ?? DEFAULT_PRODUCT
  const lines = [
    product,
    input.schoolName ? input.schoolName : null,
    "",
    input.bodyText,
    "",
    `- ${product}`,
    input.supportEmail ? `Support: ${input.supportEmail}` : null,
  ].filter((line): line is string => line !== null)
  return lines.join("\n")
}

export function wrapAdminOutboundHtml(input: { bodyHtml: string; productName?: string }): string {
  const product = input.productName ?? DEFAULT_PRODUCT
  return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/></head>
<body style="margin:0;padding:24px;background:#f3f4f6;font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;">
  <div style="max-width:640px;margin:0 auto;background:#ffffff;border-radius:8px;padding:32px;border:1px solid #e5e7eb;">
    <p style="margin:0 0 24px;font-size:12px;font-weight:600;letter-spacing:0.04em;text-transform:uppercase;color:#6b7280;">${escapeHtml(product)}</p>
    <div style="font-size:15px;line-height:1.65;color:#111827;">${input.bodyHtml}</div>
  </div>
</body>
</html>`
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
}