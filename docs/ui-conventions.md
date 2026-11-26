# UI conventions (MMK web apps)

Applies to **platform-admin**, **school-admin**, **portal**, **admission-portal**, and future product surfaces. The marketing **landing** site follows the same toast and status-chip rules where relevant.

## Toasts

Admin and staff should get immediate feedback when an **important action** succeeds or fails (saves, status changes, uploads, lifecycle, passwords). Use **[Sonner](https://sonner.emilkowal.ski/)** only.

### Setup

- Mount `<Toaster />` once in the app root layout via `@/components/ui/sonner` (already includes `richColors`, `closeButton`, `position="top-right"`, `theme="light"`).
- Do not add custom toast managers or Base UI toast stacks for product apps.

### Helpers (`@/lib/notify`)

Each Next.js app that uses toasts has a small wrapper so titles and API errors stay consistent:

```tsx
import { notifySuccess, notifyError, notifyApiFailure } from "@/lib/notify"

notifySuccess("Academic year updated")
notifySuccess("Academic year deactivated", "You can edit dates or activate again when ready.")
notifyApiFailure(caught, "Academic year was not updated")
notifyError("Image not uploaded", "Choose an image under 5 MB.")
```

- **Title:** Short past-tense outcome (`"School profile saved"`, `"Password updated"`).
- **Description:** Optional extra context (next step, masked email, validation detail).
- **`notifyApiFailure`:** Use in `catch` after `api()`; descriptions come from `formatApiFailureDescription` (field labels and plain language - never raw Zod paths or regex patterns in toasts).
- **Server validation:** Zod schemas must use admin-readable `message` strings; avoid naked `.regex()` without a message.

Prefer **toasts** for mutations and background outcomes. Keep **inline text** under sign-in and recovery forms where the error belongs next to the fields.

### Required fields

Labels for required inputs show a red **\*** after the label text (`text-destructive`), in addition to the native `required` attribute on the control. Optional fields omit the asterisk.

### Button as link

When `Button` uses `render={<Link href="…" />}`, set **`nativeButton={false}`** so Base UI does not expect a native `<button>` (avoids console warnings and keeps link semantics).

## Confirmations and alerts

Product UIs must **not** use native browser dialogs (`window.confirm`, `window.alert`, `window.prompt`). They break branding, accessibility, and focus management.

- **Destructive or irreversible actions** (delete, archive, suspend): use Shadcn **`AlertDialog`** via the shared wrapper **`ConfirmDialog`** (`school-admin/components/confirm-dialog.tsx`, same pattern on other apps as they gain flows).
- **Copy:** title = short question (`"Remove section?"`); description = consequence in plain language; primary action = specific verb (`"Remove section"`), not generic `"OK"`.
- **State:** open the dialog from the Remove button (`removeId` / `removeSectionId` in state); run the API call in `onConfirm`; close on success; keep the dialog open while `pending` so the user sees `"Working..."`.
- **Informational messages** (no second step): use a toast (`notifySuccess` / `notifyError`) or inline copy - never `alert()`.
- **Larger flows** (forms, OTP): use **`Dialog`**, not `AlertDialog`.

```tsx
import { ConfirmDialog } from "@/components/confirm-dialog"

<ConfirmDialog
  open={removeId !== null}
  onOpenChange={(open) => {
    if (!open && !pending) setRemoveId(null)
  }}
  title="Remove shift?"
  description="Timetables will use a new configuration when you build them."
  confirmLabel="Remove shift"
  pending={pending}
  onConfirm={confirmRemove}
/>
```

### Rollout status

| Surface | Toaster mounted | `lib/notify` | Action toasts on admin flows |
| --- | --- | --- | --- |
| **platform-admin** | Yes | Yes | Schools (create/edit/lifecycle/branding), password |
| **school-admin** | Yes | Yes | Profile, branding, academic years, school setup, academic management, password |
| **portal** | Yes | _Add when migrating features_ | Planned - use same helpers |
| **admission-portal** | Yes | _Add when migrating features_ | Planned |
| **mobile (Expo)** | N/A | _Future_ | Use a native toast/snackbar (e.g. soonest: `react-native-toast-message` or Gluestack overlay) with the **same title/description copy** as web; see `docs/mobile/notifications.md` |

## Sidebar module search

Where apps expose **filter-nav search** (`SidebarSearch` + `NavSearchProvider`), the search field lives **only in the sidebar** - not duplicated in the top header bar. The header keeps breadcrumbs (and role-specific actions such as notifications). **platform-admin**, **school-admin**, and **portal** follow this pattern.

## Time of day (12-hour clock)

- **All product UIs** show clock times in **12-hour format with AM/PM** only (example: `9:00 AM`, `5:30 PM`). Do not show 24-hour `HH:MM` to admins, staff, students, or parents.
- **Entry:** use native `<input type="time">` via `Time12Field` in School Admin. The control value is converted to 12-hour strings for the API and for all labels elsewhere on the page.
- **API:** request and response bodies use the same 12-hour strings. The server normalizes to 24-hour `HH:MM` internally for storage and comparisons.
- **Helpers:** `school-admin/lib/time.ts`, `platform-admin/lib/time.ts`, `server/src/lib/time-12h.ts`.
- **Portal and mobile:** when calendar/shift/timetable screens ship, reuse the same copy and formatting rules.

## Lifecycle status chips

School lifecycle and the same literal statuses elsewhere use **`StatusBadge`** from `@/components/status-badge`. Do not hand-pick `Badge` variants for these values.

| Normalized status | Color (Tailwind) | Use for |
| --- | --- | --- |
| `active` | `green-500` | Live / enabled |
| `suspended`, `suspend` | `yellow-500` | Temporarily disabled |
| `archived`, `archive` | `red-500` | Ended / removed |

Any other label (e.g. `scheduled`, `ended`, provisioning states) uses **`Badge variant="secondary"`** or **`outline`** via `StatusBadge` fallback - not primary/destructive unless it is a separate UX meaning (actions, not status).

```tsx
import { StatusBadge } from "@/components/status-badge"

<StatusBadge value={school.status} />
<StatusBadge value={school.subscriptionStatus} />
```

When adding new screens, reuse `StatusBadge` for any column or field that shows active / suspended / archived semantics.

## Sensitive school lifecycle actions

Suspending or archiving a school requires **email OTP** for the signed-in platform administrator:

1. `POST .../lifecycle-verification/request` with `{ action }`
2. `POST .../lifecycle-verification/verify` with `{ action, code }` → `verificationToken`
3. `POST .../suspend` or `.../archive` with `{ verificationToken, reason? }`

**Activate** does not require OTP. OTP jobs are queued in `email_jobs` (`platform_admin_lifecycle_otp`). In non-production environments the server log may include `devOtp` when delivery is not configured.