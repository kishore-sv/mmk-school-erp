# Mobile — action feedback (planned)

The MMK mobile app does not use Sonner. When admin or staff flows are implemented in **Expo/React Native**, show the same **title and description** copy as web admin toasts.

## Rules (align with `docs/ui-conventions.md`)

- Display all clock times in **12-hour AM/PM** format, matching web apps (`9:00 AM`, not `09:00`).

- Confirm **saves**, **status changes**, **uploads**, and **password updates** with a short success message.
- On failure, show a short title plus the API or validation message in the body.
- Do not rely only on silent navigation after a mutation.

## Suggested implementation (when building features)

1. Add a single app-level notifier (toast/snackbar component mounted in the root layout).
2. Mirror the web helpers conceptually:
   - `notifySuccess(title, description?)`
   - `notifyApiFailure(caught, title)`
3. Reuse the same strings as `school-admin/lib/notify.ts` and `platform-admin/lib/notify.ts` for equivalent actions.

## Status

**Not implemented** in the mobile package yet. Web **platform-admin** and **school-admin** are the reference.