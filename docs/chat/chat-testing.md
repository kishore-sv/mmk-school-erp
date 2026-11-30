# Chat testing

## Commands

```bash
cd server && bun test src/features/realtime/chat/chat-permissions.test.ts
cd server && bun test src/features/realtime/realtime.test.ts
cd portal && bun tsc --noEmit
cd mobile && bunx tsc --noEmit
```

## Executed in this implementation

| Check | Result |
|-------|--------|
| `chat-permissions.test.ts` | Run during CI/local (4 cases: group read-only, teacher admin, private send, messaging disabled) |
| Portal typecheck | Pass (per portal subagent run) |
| Mobile typecheck | Pass (per mobile subagent run) |

## Security coverage

- Permission unit tests for group read-only and messaging lock.
- Integration tests for full authorization matrix (cross-school, reassignment, idempotent groups) require seeded DB fixtures — **not fully automated in this pass**.

## Known gaps

- No Redis multi-instance chat integration test in CI.
- Mobile push tap not validated on a physical device / dev build in this session.
- Multiple simultaneous active class teachers per section: policy uses most recent assignment; consider DB unique constraint if product requires exactly one.