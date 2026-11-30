# Parent–teacher chat architecture

## Database

Additive migration `0033_parent_teacher_chat.sql` extends:

- `chat_conversations` — `conversation_type`, `student_id`, `parent_account_id`, academic scope FKs, `status`, `messaging_enabled`, partial unique indexes for PRIVATE and CLASS_GROUP.
- `chat_conversation_participants` — `participant_role`, `membership_status`, `left_at`, `last_read_at`.

Existing message, read receipt, and idempotency tables are unchanged.

## Services

| Module | Role |
|--------|------|
| `chat-provisioning.service.ts` | Idempotent group/private creation, membership reconcile |
| `chat-eligibility.service.ts` | Teacher contact search |
| `chat.service.ts` | List, send, read, unread counts, authorization |
| `chat-notifications.service.ts` | `CHAT_MESSAGE_RECEIVED` via notification outbox |
| `chat-hooks.ts` | Post-commit triggers from academic services |

## HTTP (portal + mobile `/realtime`)

- `GET /chat/conversations`
- `GET /chat/conversations/unread-count`
- `GET /chat/contacts?q=` (teacher)
- `POST /chat/conversations/private` (teacher)
- `GET /chat/conversations/:id`
- `GET /chat/conversations/:id/messages?before=`
- `POST /chat/conversations/:id/messages`
- `POST /chat/conversations/:id/read`

Only `portal_teacher` and `portal_parent` may call chat routes.

## Socket.IO

Reuses existing server and Redis adapter. Events: `chat:message:send`, `chat:message:new`, `chat:message:ack`, `chat:read:update`, `chat:typing:*`, `chat:conversation:join` (typing gated by participant check).

## Clients

- **Portal:** `portal/lib/chat/*`, `portal-parent-teacher-chat.tsx`
- **Mobile:** `mobile/services/chat/*`, native list/thread screens, FCM deep link via `notification-deep-link.ts`

## Push

Existing FCM worker and outbox; communication category uses generic lock-screen copy in `push-privacy.ts`.