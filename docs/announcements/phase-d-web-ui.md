# Announcements — Phase D web UI

## Summary

Phase D adds announcement management and inbox experiences to **platform-admin**, **school-admin**, and **portal**, consuming the Phase C REST and Socket.IO APIs under `/v1/*/realtime/announcements`.

## Backend adjustments (minimal, documented blockers)

| Change | Reason |
| --- | --- |
| `POST .../attachments/uploads/:uploadId/complete` (school + platform) | Phase C had upload intent and attach, but no way to mark `storage_uploads` completed after presigned PUT |
| Attachments on `GET .../manage/:id` | Management editor needs attachment list |
| `scope`, `attachmentCount`, attachments on inbox DTOs | Inbox list/detail UI and source labels |
| Platform `DELETE .../attachments/:attachmentId` | Symmetry with school routes |
| Notification route `school_admin` destination → platform inbox | Deep links open received platform announcements, not the compose screen |

## Routes and pages

### Platform Admin

| Route | UI |
| --- | --- |
| `/sections/announcements` | List, filters, create/edit/publish/schedule/archive, recipient preview, attachments |

### School Admin

| Route | UI |
| --- | --- |
| `/notifications-communication/announcements` | School-scoped management (teachers/parents/students, optional class/sections) |
| `/notifications-communication/platform-announcements` | Inbox for platform-published announcements (read-only) |

### Portal (teacher / student / parent)

| Route | UI |
| --- | --- |
| `/{role}/announcements` | Two-pane inbox (list + reader), responsive single-pane on narrow viewports |
| Query `?announcementId=` | Opens matching inbox row after notification deep link |

## API endpoints consumed

Base: `GET/POST/PATCH/DELETE` under `/realtime/announcements` (proxied per app).

| Operation | Method | Path |
| --- | --- | --- |
| List management | GET | `/manage` |
| Get management | GET | `/manage/:id` |
| Create draft | POST | `/` |
| Update draft | PATCH | `/:id` |
| Preview recipients | POST | `/:id/preview-recipients` → `{ count }` |
| Publish | POST | `/:id/publish` → `{ dto, idempotent }` |
| Schedule | POST | `/:id/schedule` |
| Archive | POST | `/:id/archive` |
| Inbox page | GET | `/inbox?cursor=` |
| Unread count | GET | `/inbox/unread-count` |
| Inbox detail | GET | `/inbox/:inboxId` |
| Mark read | PATCH | `/inbox/:inboxId/read` |
| Mark all read | POST | `/inbox/read-all` |
| Attachment intent | POST | `/:id/attachments/intent` |
| Complete upload | POST | `/:id/attachments/uploads/:uploadId/complete` |
| Attach | POST | `/:id/attachments` |
| Remove attachment | DELETE | `/:id/attachments/:attachmentId` |
| Download (recipient) | GET | `/:announcementId/attachments/:attachmentId/download` |

Platform school search for targeting: `GET /schools?q=&status=active&page=&pageSize=` (platform admin only).

School class/section targeting: `GET /grades`, `GET /sections`.

## Permission mapping (UI hints; server RBAC is authoritative)

| Actor | Management | Inbox |
| --- | --- | --- |
| Platform admin | Platform router, full platform audiences + school targeting | N/A in this milestone |
| School admin | `communication.announcements` write on school router | Same auth; platform inbox read-only |
| Portal roles | No management UI | Recipient match on `announcement_recipients` |

## Attachment workflow

1. Save draft (announcement id).
2. `attachments/intent` → presigned PUT.
3. PUT file to storage.
4. `attachments/uploads/:uploadId/complete`.
5. `POST attachments` with `uploadId` + `displayName`.
6. Recipients download via `download` endpoint (short-lived URL); UI does not cache URLs.

## Socket integration

Events: `announcement:new`, `announcement:updated`, `announcement:archived` on existing authenticated socket connections.

| App | Provider |
| --- | --- |
| school-admin | `RealtimeProvider` dispatches `mmk:announcements-changed` |
| portal | `PortalRealtimeProvider` (same pattern) |
| platform-admin | No inbox; management list refresh is manual or post-mutation |

Inbox panels refetch on socket events and custom event; pagination uses REST `cursor`.

## Query / cache strategy

No React Query: `useState` + `useCallback` loaders, invalidate by refetch after mutations. Recipient preview cleared when targeting fields change.

## Responsive behavior

Inbox uses CSS grid: list + detail on `lg+`; selecting a row shows full-width detail below `lg` with back control.

## Tests

| Suite | Command |
| --- | --- |
| Server announcements | `bun --cwd server test src/features/announcements/announcements.test.ts` |
| App typecheck | `bun --cwd platform-admin typecheck`, same for `school-admin`, `portal` |

## Known limitations

- Management list APIs return up to 100 rows; client-side search/filter only (no server title filter).
- Recipient preview returns **total count only** (no per-audience breakdown from API).
- Notification registry `portal` destination is `/parent/announcements`; teacher/student should use role-prefixed URLs with `?announcementId=` until role-aware routing is added.
- Platform admin has no dedicated notification bell wiring for announcement deep links in this pass.
- No dedicated frontend test runner in apps beyond Bun unit tests for small helpers.

## Phase D blockers resolved in backend

See table at top. Without upload-complete and attachment listing, Phase D attachment and editor requirements could not be met against Phase C alone.