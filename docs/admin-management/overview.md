# Admin management overview

School Admin supports one protected **Super Admin** per school (the first provisioned administrator) and additional **custom administrators** assigned to school-defined roles.

## Super Admin

- Created when Platform Admin provisions the school (`is_super_admin = true`).
- Cannot be edited or deactivated through the Admin directory UI.
- Bypasses page and API permission checks.

## Custom administrators

- Created by a Super Admin (or any administrator granted `admin.create`).
- Assigned exactly one active role.
- Permissions come from that role until the role is changed.
- Must change the initial password on first sign-in (`must_change_password`).
- Welcome email delivery is **not implemented**; initial passwords are only logged in development on the API server.
- Creating an administrator as **Super Admin** requires a one-time email verification code sent to the super administrator’s email (logged on the API terminal in development when email is not configured).

## Where to manage

| Screen | Route |
| --- | --- |
| Admin directory | `/admins` |
| Roles & permissions | `/admins/roles-permissions` |

## MFA

Multi-factor authentication is **not implemented** for School Admin in this milestone. MFA columns in the UI show “Not enabled”.

## Related docs

- [implementation-status.md](./implementation-status.md)
- [roles-and-permissions.md](./roles-and-permissions.md)
- [authorization-architecture.md](./authorization-architecture.md)